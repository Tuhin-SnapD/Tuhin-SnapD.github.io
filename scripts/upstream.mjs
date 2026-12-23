// One list, rendered everywhere it is counted.
//
// data/upstream.json is the only place a merged pull request is recorded:
// repo, label, number, title, merged_at and a one-line note. The open-source
// view, the MERGED UPSTREAM stat, the About sentence that names the projects
// and the terminal's boot line all come from it, so adding a merge is one
// object in that file and nothing typed twice.
import { readFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url).pathname;

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const escape = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Titles arrive as Markdown. The page is set in a monospace face already, so
// the backticks would print as literal characters rather than as code.
const clean = (s) => escape(String(s).replace(/`/g, ''));

export async function loadUpstream() {
  const raw = JSON.parse(await readFile(root + 'data/upstream.json', 'utf8'));
  return raw
    .slice()
    .sort((a, b) => {
      const ra = a.rank || Infinity;
      const rb = b.rank || Infinity;
      if (ra !== rb) return ra - rb;
      return Date.parse(b.merged_at) - Date.parse(a.merged_at);
    })
    .map((pr) => {
      // The day the merge landed in Bengaluru, which is the timezone the rest
      // of the site is written in. Shifting the instant and reading it back in
      // UTC keeps the build machine's own timezone out of the result.
      const d = new Date(Date.parse(pr.merged_at) + IST_OFFSET_MS);
      return {
        ...pr,
        url: `https://github.com/${pr.repo}/pull/${pr.number}`,
        day: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
      };
    });
}

export function renderRows(entries) {
  return entries
    .filter((pr) => pr.rank)
    .sort((a, b) => a.rank - b.rank)
    .map(
      (pr) => `              <li>
                <div class="pr-h">
                  <a href="${pr.url}" target="_blank" rel="noopener">${escape(pr.label)} #${pr.number}</a
                  ><span>MERGED ${pr.day}</span>
                </div>
                <p class="pr-t">${clean(pr.title)}</p>
                <p>${clean(pr.writeup)}</p>
              </li>`
    )
    .join('\n');
}

function namesSentence(entries) {
  // One project can land more than one pull request; name it once here.
  const names = [...new Set(entries.map((pr) => pr.name || pr.label))];
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

// Rewrites the list, both counts and the About sentence. Every pattern is
// anchored on markup or wording that is stable, so a second run is a no-op.
export function applyUpstream(html, entries) {
  const n = entries.length;
  let out = html;

  out = out.replace(
    /(<ul class="prs"[^>]*>)[\s\S]*?(<\/ul>)/,
    (_m, open, close) => open + '\n' + renderRows(entries) + '\n            ' + close
  );

  out = out.replace(/(<b>)\d+(<\/b><span>merged upstream<\/span>)/, `$1${n}$2`);

  out = out.replace(/Merged upstream in [^.<]*\./, `Merged upstream in ${namesSentence(entries)}.`);

  return out;
}

// The terminal's boot line counts the same list.
export function applyUpstreamToScript(js, entries) {
  return js.replace(/(mounting \/open-source \.+) \d+( merged upstream)/, `$1 ${entries.length}$2`);
}
