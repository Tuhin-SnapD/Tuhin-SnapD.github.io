// Emits one static, crawlable page per view from the single-page source.
//
// The console is one document with five sections, four of them `hidden`. That is
// fine for a person with JavaScript and useless for a crawler that wants a URL,
// a title and visible text per section. This runs after the game build and
// writes dist/{slug}/index.html with exactly one section visible, its own
// title, description, canonical and Open Graph tags, and the dock links
// rewritten to real paths. The runtime script then upgrades those pages back
// into the single-page console.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const root = new URL('..', import.meta.url).pathname;
const dist = root + 'dist';
const SITE = 'https://tuhin-snapd.github.io';
const TODAY = new Date().toISOString().slice(0, 10);

export const VIEWS = [
  {
    key: 'about',
    slug: '',
    label: 'About',
    schema: 'ProfilePage',
    title: 'Tuhin Chakrabarty — Software Engineer 2 at PayU, Bengaluru',
    description:
      'Software engineer in Bengaluru building payment and consent infrastructure in Python on Kubernetes and AWS. Projects, open source and work history.'
  },
  {
    key: 'work',
    slug: 'work',
    label: 'Work',
    schema: 'ProfilePage',
    title: 'Work — Tuhin Chakrabarty, PayU and Bank of America',
    description:
      'Four years in fintech and capital markets: consent and credit infrastructure at PayU, trading-platform tooling at Bank of America, and a B.Tech from VIT Vellore.'
  },
  {
    key: 'projects',
    slug: 'projects',
    label: 'Projects',
    schema: 'CollectionPage',
    title: 'Projects — Tuhin Chakrabarty',
    description:
      'Fourteen repositories in Python, Go, Rust and TypeScript: CodeMind, Traceveil, paisa-rs, ModelMesh, shardx and more, each marked as running, built or design only.'
  },
  {
    key: 'oss',
    slug: 'open-source',
    label: 'Open source',
    schema: 'CollectionPage',
    title: 'Open source — Tuhin Chakrabarty',
    description:
      'Merged upstream in the Kubernetes Python client, APScheduler, pointblank, miniflux and GoReleaser: what each merged change fixes.'
  },
  {
    key: 'contact',
    slug: 'contact',
    label: 'Contact',
    schema: 'ContactPage',
    title: 'Contact — Tuhin Chakrabarty',
    description:
      'Email, GitHub, LinkedIn, HackerRank, a one-page résumé and the long-form portfolio for Tuhin Chakrabarty, software engineer in Bengaluru.'
  }
];

import { loadUpstream, applyUpstream } from './upstream.mjs';

const UPSTREAM = await loadUpstream();

const CRAWL = `<p class="crawl">Tuhin Chakrabarty is a software engineer in Bengaluru, India. He builds payment and consent infrastructure in Python, Go and C++ on Kubernetes and AWS, with OpenTelemetry, Prometheus and Grafana for observability, and writes developer tools in the open.</p>`;

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Per-page structured data: a breadcrumb every subpage, plus the page type that
// matches what the page actually is. The Person and WebSite nodes live in
// index.html and are referenced by @id, so the graph stays one graph.
function pageSchema(view) {
  const url = SITE + (view.slug ? '/' + view.slug + '/' : '/');
  const graph = [
    {
      '@type': view.schema || 'WebPage',
      '@id': url + '#page',
      url,
      name: view.title,
      description: view.description,
      isPartOf: { '@id': SITE + '/#website' },
      about: { '@id': SITE + '/#person' },
      inLanguage: 'en'
    }
  ];
  if (view.slug) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': url + '#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Tuhin Chakrabarty', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: view.label, item: url }
      ]
    });
  }
  return `    <script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n    </script>`;
}

function rewriteHead(html, view) {
  const url = SITE + (view.slug ? '/' + view.slug + '/' : '/');
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escape(view.title)}</title>`);
  // prettier wraps the long meta tags across lines, so match any whitespace
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escape(view.description)}" />`
  );
  out = out.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`);
  out = out.replace(
    /<meta property="og:url" content="[^"]*" \/>/,
    `<meta property="og:url" content="${url}" />`
  );
  out = out.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${escape(view.title)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escape(view.description)}" />`
  );
  out = out.replace(/<meta name="twitter:title"[^>]*\/>\n?/, '');
  out = out.replace('</head>', `${pageSchema(view)}\n  </head>`);
  out = out.replace(
    /<meta name="twitter:image:alt"[^>]*\/>/,
    (m) =>
      m +
      `\n<meta name="twitter:title" content="${escape(view.title)}" />\n<meta name="twitter:description" content="${escape(view.description)}" />`
  );
  return out;
}

function showOnly(html, key) {
  let out = html;
  // one h1 per page: the heading of the section this page shows. The source
  // document has the about heading as its only h1, so every other page used to
  // ship an h1 reading "about" with its own heading a level down.
  out = out.replace(/<(h1|h2) class="h" id="h-([a-z]+)">([\s\S]*?)<\/\1>/g, (m, tag, name, inner) =>
    name === key ? `<h1 class="h" id="h-${name}">${inner}</h1>` : `<h2 class="h" id="h-${name}">${inner}</h2>`
  );
  // every section: hidden unless it is this one
  out = out.replace(/<section class="view" id="view-([a-z]+)"([^>]*)>/g, (m, name, rest) => {
    const clean = rest.replace(/\s*hidden(="")?/, '');
    return name === key
      ? `<section class="view" id="view-${name}"${clean}>`
      : `<section class="view" id="view-${name}"${clean} hidden>`;
  });
  // dock: mark the current one
  out = out.replace(/<a class="dock-btn([^"]*)" data-go="([a-z]+)"/g, (m, cls, name) => {
    const active = name === key;
    const classes = cls.replace(/\s*\bon\b/, '');
    return `<a class="dock-btn${classes}${active ? ' on' : ''}" data-go="${name}"`;
  });
  return out;
}

export async function buildPages() {
  const src = applyUpstream(await readFile(root + 'index.html', 'utf8'), UPSTREAM);

  for (const view of VIEWS) {
    let html = rewriteHead(src, view);
    html = showOnly(html, view.key);
    const dir = view.slug ? `${dist}/${view.slug}` : dist;
    await mkdir(dir, { recursive: true });
    await writeFile(`${dir}/index.html`, html);
  }

  // sitemap + robots
  const urls = VIEWS.map(
    (v) =>
      `  <url>\n    <loc>${SITE}${v.slug ? '/' + v.slug + '/' : '/'}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${v.slug ? '0.7' : '1.0'}</priority>\n  </url>`
  ).join('\n');

  await writeFile(
    dist + '/sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );

  await writeFile(
    dist + '/robots.txt',
    `User-agent: *\nAllow: /\nDisallow: /preview/\nDisallow: /game/\n\nSitemap: ${SITE}/sitemap.xml\n`
  );

  // 404 for GitHub Pages: any unknown path gets this instead of their bare page
  await writeFile(dist + '/404.html', await readFile(root + 'scripts/404.html', 'utf8'));

  console.log(
    'pages: ' +
      VIEWS.map((v) => (v.slug ? '/' + v.slug + '/' : '/')).join(' ') +
      ', 404.html, sitemap.xml, robots.txt'
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await buildPages();
}
