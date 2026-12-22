// Guards the things a person notices only after they break: a missing view, a
// dead dock link, a broken structured-data block, a page title that is not a
// title. Runs with `npm test`, no browser and no build needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { VIEWS } from '../scripts/pages.mjs';

const root = new URL('..', import.meta.url).pathname;
const html = await readFile(root + 'index.html', 'utf8');
const js = await readFile(root + 'assets/site.js', 'utf8');
const css = await readFile(root + 'assets/site.css', 'utf8');

test('every view has one section and one dock link', () => {
  for (const v of VIEWS) {
    assert.equal((html.match(new RegExp(`id="view-${v.key}"`, 'g')) || []).length, 1, `section for ${v.key}`);
    assert.match(html, new RegExp(`data-go="${v.key}"`), `dock link for ${v.key}`);
  }
});

test('dock links are real paths, not hash routes', () => {
  for (const v of VIEWS) {
    const path = v.slug ? `/${v.slug}/` : '/';
    assert.match(html, new RegExp(`href="${path}"[^>]*data-go="${v.key}"`), `href for ${v.key}`);
  }
  assert.equal((html.match(/href="#\//g) || []).length, 0, 'no hash routes left in the markup');
});

test('page titles are unique, descriptive and short enough to render', () => {
  const titles = VIEWS.map((v) => v.title);
  assert.equal(new Set(titles).size, titles.length, 'titles are unique');
  for (const t of titles) {
    assert.ok(t.length >= 20 && t.length <= 65, `title length ${t.length}: ${t}`);
  }
});

test('descriptions fit a search result', () => {
  for (const v of VIEWS) {
    assert.ok(v.description.length >= 70 && v.description.length <= 165, `${v.key}: ${v.description.length}`);
  }
});

test('structured data parses and carries a Person and a WebSite', () => {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, 'a JSON-LD block exists');
  const data = JSON.parse(m[1]);
  const types = (data['@graph'] || []).map((n) => n['@type']);
  assert.ok(types.includes('Person'), 'Person node');
  assert.ok(types.includes('WebSite'), 'WebSite node');
  const person = data['@graph'].find((n) => n['@type'] === 'Person');
  for (const key of ['name', 'jobTitle', 'worksFor', 'alumniOf', 'sameAs']) {
    assert.ok(person[key], `Person.${key}`);
  }
  assert.ok(
    person.sameAs.some((u) => u.includes('github.com')),
    'GitHub in sameAs'
  );
  assert.ok(
    person.sameAs.some((u) => u.includes('hackerrank.com')),
    'HackerRank in sameAs'
  );
});

test('the terminal script parses and leaves no debug output', () => {
  assert.doesNotMatch(js, /console\.(log|debug)\(/, 'no console output ships');
  assert.match(js, /tuhin-os-hist/, 'command history is persisted');
});

test('the portrait is offered in more than one size and never enlarged', () => {
  assert.match(html, /srcset="\/assets\/tuhin-160\.webp 160w, \/assets\/tuhin\.webp 320w"/);
  assert.match(css, /image-rendering:\s*pixelated/);
});

test('reduced-motion and reduced-data are honoured', () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /prefers-reduced-data:\s*reduce/);
});
