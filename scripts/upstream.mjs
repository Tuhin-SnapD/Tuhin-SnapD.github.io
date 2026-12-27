// One list, rendered everywhere it is counted.
//
// data/upstream.json is the only place merged work is recorded: one object per
// repository, with the merged pull requests it holds. The open-source view, the
// MERGED UPSTREAM stat, the About sentence that names the projects and the
// terminal's boot line all come from it, so adding a merge is one entry in that
// file and nothing typed twice.
import { readFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url).pathname;

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const escape = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Titles arrive as Markdown. The page is set in a monospace face already, so
// the backticks would print as literal characters rather than as code.
const clean = (s) => escape(String(s).replace(/`/g, ''));

// The day a merge landed in Bengaluru, which is the timezone the rest of the
// site is written in. Shifting the instant and reading it back in UTC keeps the
// build machine's own timezone out of the result.
function istParts(iso) {
  const d = new Date(Date.parse(iso) + IST_OFFSET_MS);
  return {
    day: d.getUTCDate(),
    month: d.getUTCMonth(),
    year: d.getUTCFullYear(),
    stamp: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  };
}

function dayLabel(iso) {
  const p = istParts(iso);
  return `${p.day} ${MONTHS[p.month]} ${p.year}`;
}

// A single day prints as itself; a range prints as the first and last day, in
// the month of the later one when they share it.
function spanLabel(prs) {
  const parts = prs.map((pr) => istParts(pr.merged_at)).sort((a, b) => a.stamp - b.stamp);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (first.stamp === last.stamp)
    return dayLabel(prs.find((pr) => istParts(pr.merged_at).stamp === first.stamp).merged_at);
  if (first.month === last.month && first.year === last.year) {
    return `${first.day}\u2013${last.day} ${MONTHS[last.month]} ${last.year}`;
  }
  return `${first.day} ${MONTHS[first.month]} \u2013 ${last.day} ${MONTHS[last.month]} ${last.year}`;
}

export async function loadUpstream() {
  const raw = JSON.parse(await readFile(root + 'data/upstream.json', 'utf8'));
  return raw
    .slice()
    .sort((a, b) => {
      const ra = a.rank || Infinity;
      const rb = b.rank || Infinity;
      if (ra !== rb) return ra - rb;
      return Date.parse(b.prs[0].merged_at) - Date.parse(a.prs[0].merged_at);
    })
    .map((project) => {
      const latest = project.prs.map((pr) => Date.parse(pr.merged_at)).sort((a, b) => b - a)[0];
      return {
        ...project,
        count: project.prs.length,
        day: spanLabel(project.prs),
        latest,
        url: `https://github.com/${project.repo}`,
        links: project.prs.map((pr) => ({
          number: pr.number,
          url: `https://github.com/${project.repo}/pull/${pr.number}`
        }))
      };
    });
}

export function renderRows(entries) {
  return entries
    .filter((project) => project.rank)
    .sort((a, b) => a.rank - b.rank)
    .map(
      (project) => `              <li>
                <div class="pr-h">
                  <a href="${project.url}" target="_blank" rel="noopener">${escape(project.repo)}</a
                  ><span>${project.count} MERGED · ${project.day}</span>
                </div>
                <p class="pr-t">${clean(project.headline)}</p>
                <p>
                  ${clean(project.writeup)}
                  ${project.links
                    .map((link) => `<a href="${link.url}" target="_blank" rel="noopener">#${link.number}</a>`)
                    .join(' ')}
                </p>
              </li>`
    )
    .join('\n');
}

function namesSentence(entries) {
  // One entry per repository, so a name appears once by construction.
  const names = entries.map((project) => project.name || project.repo);
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length > 6) {
    return names.slice(0, 5).join(', ') + ' and ' + (names.length - 5) + ' more';
  }
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

const totalMerges = (entries) => entries.reduce((sum, project) => sum + project.count, 0);

// Rewrites the list, both counts and the About sentence. Every pattern is
// anchored on markup or wording that is stable, so a second run is a no-op.
export function applyUpstream(html, entries) {
  const n = totalMerges(entries);
  let out = html;

  out = out.replace(
    /(<ul class="prs"[^>]*>)[\s\S]*?(<\/ul>)/,
    (_m, open, close) => open + '\n' + renderRows(entries) + '\n            ' + close
  );

  out = out.replace(/(<b>)\d+(<\/b><span>merged upstream<\/span>)/, `$1${n}$2`);

  // The merge count and the live-demo count are derived, because both were typed
  // by hand once and drifted on the first refresh. The project and repository
  // counts are not: they belong to the projects view, which has its own list.
  const liveDemos = (out.match(/class="badge live">LIVE DEMO</g) || []).length;
  out = out.replace(/(<b>)\d+(<\/b><span>live demos<\/span>)/, `$1${liveDemos}$2`);
  // The marquee names his projects, not the upstream repositories. Those two
  // counts happened to be the same number in the copy and drifted apart the
  // moment one of them changed, so only the live-demo count is derived here.
  out = out.replace(/(\d+ PROJECTS \u00b7 <b>\s*)\d+( LIVE DEMOS<\/b>)/g, `$1${liveDemos}$2`);
  out = out.replace(/OPEN SOURCE: \d+( UPSTREAM MERGES?)/g, `OPEN SOURCE: ${n}$1`);

  out = out.replace(/Merged upstream in [^.<]*\./, `Merged upstream in ${namesSentence(entries)}.`);

  return out;
}

// The terminal's boot line counts the same list.
export function applyUpstreamToScript(js, entries) {
  return js.replace(/(mounting \/open-source \.+) \d+( merged upstream)/, `$1 ${totalMerges(entries)}$2`);
}
