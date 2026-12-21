// The spine. Every fact here is Tuhin's own account of his life (Dec 2026).
// Chapter titles are the real names on purpose: the timeline alone should
// read as him. Chapter 9 stays abstract by his request.
export const TITLE = 'In Transit';
export const TAGLINE = 'eleven places that made a software engineer';

export const CHAPTERS = [
  { key: 'boisar',    name: 'Boisar',                  place: 'Thane district', year: '2001',          sub: 'First light',           accent: '#3b82f6', duration: 13,
    line: 'Born in Boisar, in Thane district.' },
  { key: 'pune',      name: 'Pune',                    place: '',               year: 'one year',      sub: 'Somewhere new',         accent: '#7fb0ff', duration: 14,
    line: 'One year in Pune, before the map moved again.' },
  { key: 'kamala',    name: 'Kamala Niketan',          place: 'Thane',          year: 'six years',     sub: 'The long classroom',    accent: '#34d399', duration: 15,
    line: 'Six years at Kamala Niketan. The first place that felt like mine.' },
  { key: 'bharuch',   name: 'Rajashree Vidya Mandir',  place: 'Bharuch',        year: 'five years',    sub: 'The river town',        accent: '#f5b544', duration: 15,
    line: 'Five years in Bharuch, at Rajashree Vidya Mandir.' },
  { key: 'vadodara',  name: 'Vadodara',                place: '',               year: 'fifteen',       sub: 'People smarter than me', accent: '#a78bfa', duration: 16,
    line: 'Fifteen, in Vadodara. I met people smarter than any I had known.' },
  { key: 'fiitjee',   name: 'FIITJEE',                 place: 'Delhi',          year: '2019',          sub: 'The attempt',           accent: '#f87171', duration: 16,
    line: 'The IIT attempt did not land. I went to VIT instead.' },
  { key: 'vit',       name: 'VIT Vellore',             place: '',               year: '2019 - 2023',   sub: 'Switching tracks',      accent: '#22d3ee', duration: 17,
    line: 'ECE and biomedical engineering, a merit topper, then CSE. Design first, then frontend, then the whole stack.' },
  { key: 'giftcity',  name: 'GIFT City',               place: 'Bank of America', year: '2023 - 2025',  sub: 'Global Markets',        accent: '#60a5fa', duration: 16,
    line: 'Placed at Bank of America in GIFT City. Two and a half years of Global Markets.' },
  { key: 'low',       name: 'The low',                 place: '',               year: '',              sub: 'Getting up',            accent: '#93a4bf', duration: 18,
    line: 'The hardest stretch of my life. The lowest I have been, mentally, physically and financially. I stood up.' },
  { key: 'payu',      name: 'PayU',                    place: 'Bengaluru',      year: 'Dec 2025',      sub: 'The ledger',            accent: '#34d399', duration: 16,
    line: 'Moved to PayU. Payments, and a consent platform I led end to end.' },
  { key: 'now',       name: 'Bengaluru',               place: '',               year: 'now',           sub: 'Somewhere bigger',      accent: '#f5b544', duration: 17,
    line: 'Still here, still building, looking for somewhere bigger.' }
];

export const CLOSING = {
  title: 'In transit.',
  body: 'Payments, consent, and the systems I build when nobody asks me to. Eleven places, about three minutes.',
  projects: [
    { name: 'ShardX', note: 'distributed search engine in Go', url: 'https://github.com/Tuhin-SnapD/shardx' },
    { name: 'ReconAI', note: 'double-entry payments ledger', url: 'https://github.com/Tuhin-SnapD/reconai' },
    { name: 'CodeMind', note: 'commit-pinned codebase intelligence', url: 'https://github.com/Tuhin-SnapD/codemind' }
  ],
  links: [
    { label: 'tuhinc.netlify.app', url: 'https://tuhinc.netlify.app' },
    { label: 'github.com/Tuhin-SnapD', url: 'https://github.com/Tuhin-SnapD' }
  ]
};
