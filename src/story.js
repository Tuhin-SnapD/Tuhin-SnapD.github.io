// The spine. Every fact here is Tuhin's own account of his life (Dec 2026).
// Chapter titles are the real names on purpose: the timeline alone should
// read as him. Chapter 9 stays abstract by his request.
export const TITLE = 'In Transit';
export const TAGLINE = 'eleven places that made a software engineer';

export const CHAPTERS = [
  { key: 'boisar',    name: 'Boisar',                  place: 'Thane district', year: '4 Sep 2001',   sub: 'First light',           accent: '#3b82f6', duration: 11,
    line: 'Born 4 September 2001, in Boisar, in Thane district. A town on the Western Railway line, out past the edge of Mumbai. The timeline starts here.' },
  { key: 'pune',      name: 'Pune',                    place: '',               year: 'one year',     sub: 'Somewhere new',         accent: '#7fb0ff', duration: 12,
    line: 'One year in Pune, then back to Thane.' },
  { key: 'kamala',    name: 'Kamala Niketan',          place: 'Thane',          year: 'six years',    sub: 'The long classroom',    accent: '#34d399', duration: 13,
    line: 'Six years, the longest I have stayed in one school.' },
  { key: 'bharuch',   name: 'Rajashree Vidya Mandir',  place: 'Bharuch',        year: 'five years',   sub: 'The river town',        accent: '#f5b544', duration: 13,
    line: 'Five years in Bharuch. A different state, a different school, a different set of names to learn.' },
  { key: 'vadodara',  name: 'Vadodara',                place: '',               year: 'fifteen',      sub: 'People smarter than me', accent: '#a78bfa', duration: 14,
    line: 'Fifteen, and the first place where the people around me were smarter than I was.' },
  { key: 'fiitjee',   name: 'FIITJEE',                 place: 'Delhi',          year: '2019',         sub: 'The attempt',           accent: '#f87171', duration: 14,
    line: 'Coaching in Delhi for the IIT attempt. It did not land. VIT instead.' },
  { key: 'vit',       name: 'VIT Vellore',             place: '',               year: '2019 - 2023',  sub: 'Switching tracks',      accent: '#22d3ee', duration: 15,
    line: '2019 to 2023. Joined ECE with a biomedical specialisation, took the merit topper credential, then switched into CSE. Design came first because I had the knack for it, the code after.' },
  { key: 'giftcity',  name: 'GIFT City',               place: 'Bank of America', year: '2023 - 2025', sub: 'Global Markets',        accent: '#60a5fa', duration: 14,
    line: 'Bank of America, Global Markets, two and a half years of trading systems.' },
  { key: 'low',       name: 'The low',                 place: '',               year: '',             sub: 'Getting up',            accent: '#93a4bf', duration: 16,
    line: 'Not every chapter is a place. This is the stretch where the things that were supposed to hold did not, all at once. I kept moving.' },
  { key: 'payu',      name: 'PayU',                    place: 'Bengaluru',      year: 'Dec 2025',     sub: 'The ledger',            accent: '#34d399', duration: 14,
    line: 'From December 2025. Payments, and the consent platform behind them, AATSP and PRISM, the second of which I led through two versions.' },
  { key: 'now',       name: 'Bengaluru',               place: '',               year: 'now',          sub: 'Somewhere bigger',      accent: '#f5b544', duration: 15,
    line: 'Platform engineering by day, and three of my own after hours, ShardX, ReconAI, CodeMind.' }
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
