// 689 (Z2) — MODEL VERSION LEAGUE TABLE.
// Each MODEL version graded on the boards it actually produced. The caller hands
// in one row per graded board pick, taken from that version's LAST pre-card
// snapshot on each card (best_picks_snapshots_v1 carries modelVersion), so a
// version is judged on what it showed before the card, not on later replays.
// When two versions both left a board on the same card, the legs they share and
// disagree on are a head-to-head on identical fights and lines: the fairest
// comparison, since different cards differ far more than versions do.
// Pure, display only: nothing here moves a pick.

export interface VlRow {
  v: number;          // MODEL_VERSION of the snapshot
  card: string;       // event dedupe key
  label: string;      // short card label for the table
  at: number;         // snapshot time (ms)
  key: string;        // fighter|stat|line, the same leg across versions
  lean: 'over' | 'under';
  hit: boolean;
}

export interface VlTally { hit: number; n: number }

export interface VlVersion {
  v: number;
  cards: string[];    // labels, oldest first
  all: VlTally;
  over: VlTally;
  under: VlTally;
}

export interface VlDuel {
  from: number;       // older version
  to: number;         // newer version
  cards: number;      // cards where both left a board
  shared: number;     // graded legs both boards held
  differ: number;     // of those, legs where they took opposite sides
  oldRight: number;   // differing legs the older version won
  newRight: number;   // differing legs the newer version won
}

export interface VlFlag { v: number; prev: number; kind: 'duel' | 'rate'; text: string }

export interface VersionLeague { versions: VlVersion[]; duels: VlDuel[]; flag: VlFlag | null }

const pct = (t: VlTally): number => (t.n ? t.hit / t.n : 0);

export function versionLeague(rows: VlRow[]): VersionLeague {
  const byV = new Map<number, { cards: Map<string, { label: string; at: number }>; all: VlTally; over: VlTally; under: VlTally }>();
  const byCard = new Map<string, Map<number, Map<string, VlRow>>>();
  for (const r of rows) {
    if (!Number.isFinite(r.v)) continue;
    let s = byV.get(r.v);
    if (!s) { s = { cards: new Map(), all: { hit: 0, n: 0 }, over: { hit: 0, n: 0 }, under: { hit: 0, n: 0 } }; byV.set(r.v, s); }
    const c = s.cards.get(r.card);
    if (!c || r.at < c.at) s.cards.set(r.card, { label: r.label, at: r.at });
    s.all.n++; if (r.hit) s.all.hit++;
    const side = r.lean === 'over' ? s.over : s.under;
    side.n++; if (r.hit) side.hit++;
    let cm = byCard.get(r.card);
    if (!cm) { cm = new Map(); byCard.set(r.card, cm); }
    let vm = cm.get(r.v);
    if (!vm) { vm = new Map(); cm.set(r.v, vm); }
    vm.set(r.key, r);
  }
  const versions: VlVersion[] = [...byV.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([v, s]) => ({
      v,
      cards: [...s.cards.values()].sort((a, b) => a.at - b.at).map(c => c.label),
      all: s.all, over: s.over, under: s.under,
    }));
  // Head-to-head: on each card, every version against the next one that left a board there.
  const duelMap = new Map<string, VlDuel>();
  for (const vm of byCard.values()) {
    const vs = [...vm.keys()].sort((a, b) => a - b);
    for (let i = 1; i < vs.length; i++) {
      const a = vm.get(vs[i - 1])!, b = vm.get(vs[i])!;
      const id = `${vs[i - 1]}>${vs[i]}`;
      let d = duelMap.get(id);
      if (!d) { d = { from: vs[i - 1], to: vs[i], cards: 0, shared: 0, differ: 0, oldRight: 0, newRight: 0 }; duelMap.set(id, d); }
      d.cards++;
      for (const [k, ra] of a) {
        const rb = b.get(k);
        if (!rb) continue;
        d.shared++;
        if (ra.lean === rb.lean) continue;
        d.differ++;
        if (ra.hit) d.oldRight++;
        if (rb.hit) d.newRight++;
      }
    }
  }
  const duels = [...duelMap.values()].sort((a, b) => b.to - a.to || b.from - a.from);
  // Flag: the newest graded version against the one before it. A head-to-head
  // on shared legs wins over raw rates, which come from different cards.
  let flag: VlFlag | null = null;
  if (versions.length >= 2) {
    const cur = versions[0], prev = versions[1];
    const duel = duels.find(d => d.to === cur.v && d.differ > 0);
    if (duel && duel.newRight < duel.oldRight) {
      flag = { v: cur.v, prev: duel.from, kind: 'duel', text: `v${cur.v} trails v${duel.from} on the legs they split: ${duel.newRight} to ${duel.oldRight} of ${duel.differ} on the same fights and lines` };
    } else if (!duel && cur.all.n >= 20 && prev.all.n >= 20 && pct(cur.all) + 0.05 < pct(prev.all)) {
      flag = { v: cur.v, prev: prev.v, kind: 'rate', text: `v${cur.v} ${Math.round(pct(cur.all) * 100)}% trails v${prev.v} ${Math.round(pct(prev.all) * 100)}% (different cards, so read it as a hint)` };
    }
  }
  return { versions, duels, flag };
}
