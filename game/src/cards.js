// Copy for the three interstitials. Every claim here comes from the project's
// own README, including what is explicitly not built yet.
export const PROJECTS = {
  shardx: {
    name: 'ShardX',
    lang: 'Go',
    role: 'distributed search engine',
    blurb:
      'A distributed search engine in Go where the reliability guarantees are measurable: sharded BM25 over Pebble, synchronous primary/replica writes, and etcd-coordinated leadership with write fencing.',
    status:
      'Phase 4: sharding, distributed BM25 and replication work today. Automatic promotion and elastic rebalancing are not built.',
    lesson:
      'This level is that fan-out. Every gate is a query crossing the shard ring, and the striped block is the node that takes no writes.',
    url: 'https://github.com/Tuhin-SnapD/shardx',
    label: 'github.com/Tuhin-SnapD/shardx'
  },
  reconai: {
    name: 'ReconAI',
    lang: 'Python',
    role: 'payments ledger and reconciliation',
    blurb:
      'A double-entry payments ledger: immutable journals, signed webhook intake, an idempotent payment lifecycle and a transactional outbox with dead-letter redrive.',
    status:
      'Phases 1-2 built. Settlement matching and the AI investigation assistant are not implemented yet.',
    lesson:
      'This level is the reconcile step. Unmatched entries need a person to look at them; the ones already matched must be left alone.',
    url: 'https://github.com/Tuhin-SnapD/reconai',
    label: 'github.com/Tuhin-SnapD/reconai'
  },
  codemind: {
    name: 'CodeMind',
    lang: 'Python',
    role: 'codebase intelligence',
    blurb:
      'Commit-pinned codebase intelligence: index a repository into symbols, routes, tests and CI history, then answer questions with citations down to the line range.',
    status: 'Phases 1-7 built, with a live demo on Hugging Face.',
    lesson:
      'This level is the trace. Stay on the chain of symbols and pick up the hops that carry one file into the next.',
    url: 'https://github.com/Tuhin-SnapD/codemind',
    label: 'github.com/Tuhin-SnapD/codemind'
  }
};

export const INTRO = [
  {
    name: 'Route the shards',
    text: 'Steer through the open gap in each shard ring. The striped block is the dead node: it takes no writes.',
    tip: 'drag anywhere, or use the arrow keys'
  },
  {
    name: 'Keep the ledger balanced',
    text: 'Catch the amber entries with the reconciler. Let the green matched ones fall through untouched.',
    tip: 'one thumb is enough'
  },
  {
    name: 'Trace the call',
    text: 'Stay inside the lit corridor, that is the call chain. Collect the amber symbols on the way.',
    tip: 'the corridor narrows'
  }
];
