// GLOW-UP 695 · FIGHTER DOSSIER — the numbers behind the 🪪 window.
//
// Everything the analyzer knows about one fighter sits in a dozen places (fight
// panels, chips, the Archive, the ledgers). The dossier window pulls it into one
// screen. This file holds the pure parts so they can be checked away from the page:
//   · dossierProps: every past prop line on him in prop_archive_v1, one per card and
//     stat (the middle of the books' lines that night), graded against what he did.
//   · dossierBets: every leg he (Abdi) placed on him, singles and slip legs, graded.
// Display only: nothing here reaches a lean.

export interface DsArchiveRow {
  fighter?: unknown; event?: unknown; date?: unknown; propType?: unknown;
  platform?: unknown; line?: unknown; result?: unknown; dismissed?: unknown;
}

export interface DsCard { event: string; ts: number; line: number; result: number; books: number }
export interface DsStat {
  key: string; label: string;
  /** Oldest first. */
  cards: DsCard[];
  over: number; under: number; push: number;
  /** Average of (what he did − the line), over his graded cards. */
  margin: number;
}

export const DS_STATS: Array<{ key: string; label: string; types: string[] }> = [
  { key: 'ss', label: 'SIG STRIKES', types: ['SS'] },
  { key: 'ss_r1', label: 'R1 STRIKES', types: ['SS_R1'] },
  { key: 'td', label: 'TAKEDOWNS', types: ['TD'] },
  { key: 'fp', label: 'FANTASY', types: ['Fantasy'] },
  { key: 'ft', label: 'FIGHT TIME', types: ['FightTime'] },
];

const median = (xs: number[]): number => {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Every graded past line on him, per stat: one entry per card (the median of the books' lines). */
export function dossierProps(rows: readonly DsArchiveRow[], name: string, same: (a: string, b: string) => boolean): DsStat[] {
  const typeToKey = new Map<string, string>();
  for (const s of DS_STATS) for (const t of s.types) typeToKey.set(t, s.key);
  const groups = new Map<string, { key: string; event: string; ts: number; lines: number[]; result: number }>();
  for (const r of rows) {
    const key = typeToKey.get(String(r?.propType || ''));
    if (!key || r.dismissed) continue;
    const line = Number(r.line), result = Number(r.result), ts = Date.parse(String(r.date || ''));
    if (r.line == null || r.result == null || !Number.isFinite(line) || line <= 0 || !Number.isFinite(result) || !Number.isFinite(ts)) continue;
    if (!same(String(r.fighter || ''), name)) continue;
    const event = String(r.event || '');
    const g = `${key}|${event.toLowerCase()}`;
    const cur = groups.get(g);
    if (cur) cur.lines.push(line);
    else groups.set(g, { key, event, ts, lines: [line], result });
  }
  return DS_STATS.map((s) => {
    const cards = [...groups.values()].filter((g) => g.key === s.key)
      .map((g): DsCard => ({ event: g.event, ts: g.ts, line: median(g.lines), result: g.result, books: g.lines.length }))
      .sort((a, b) => a.ts - b.ts);
    let over = 0, under = 0, push = 0, m = 0;
    for (const c of cards) {
      if (c.result > c.line) over++; else if (c.result < c.line) under++; else push++;
      m += c.result - c.line;
    }
    return { key: s.key, label: s.label, cards, over, under, push, margin: cards.length ? m / cards.length : 0 };
  }).filter((s) => s.cards.length > 0);
}

export interface DsBet { event: string; ts: number; stat: string; dir: 'OVER' | 'UNDER'; line: number; book: string; slip: boolean; outcome: 'hit' | 'miss' | 'push' | 'open' }
export interface DsBets { bets: DsBet[]; hit: number; miss: number; open: number }

const STAT_TYPES: Record<string, string[]> = {
  ss: ['SS'], ss_r1: ['SS_R1'], td: ['TD'], ft: ['FightTime'], fp: ['Fantasy'], fp_pp: ['Fantasy_PP'],
};

/**
 * His bets on this fighter. Singles (best_picks_placed_v1, keyed by event) carry their own
 * outcome; slip legs (parlay_placed_v1) are graded here against the archive's result for
 * that fighter, stat and card (PrizePicks FP on its own scale).
 */
export function dossierBets(
  placed: unknown, parlays: unknown, rows: readonly DsArchiveRow[], name: string,
  same: (a: string, b: string) => boolean,
): DsBets {
  const out: DsBet[] = [];
  const resultFor = (event: string, stat: string, book: string): number | null => {
    const types = stat === 'fp' && /prizepicks/.test(book) ? STAT_TYPES['fp_pp'] : STAT_TYPES[stat];
    if (!types) return null;
    const ev = event.toLowerCase();
    for (const r of rows) {
      if (!types.includes(String(r?.propType || '')) || String(r.event || '').toLowerCase() !== ev) continue;
      if (r.result == null || !same(String(r.fighter || ''), name)) continue;
      const v = Number(r.result);
      if (Number.isFinite(v)) return v;
    }
    return null;
  };
  const grade = (dir: string, line: number, v: number | null): DsBet['outcome'] => {
    if (v == null) return 'open';
    if (v === line) return 'push';
    return (dir === 'OVER') === (v > line) ? 'hit' : 'miss';
  };
  if (placed && typeof placed === 'object') {
    for (const [event, legs] of Object.entries(placed as Record<string, unknown>)) {
      if (!legs || typeof legs !== 'object') continue;
      for (const l of Object.values(legs as Record<string, Record<string, unknown>>)) {
        if (!l || !same(String(l['name'] || ''), name)) continue;
        const dir = String(l['dir'] || '').toUpperCase() === 'UNDER' ? 'UNDER' : 'OVER';
        const line = Number(l['line']);
        if (!Number.isFinite(line)) continue;
        const o = String(l['outcome'] || '');
        const outcome: DsBet['outcome'] = o === 'hit' || o === 'miss' || o === 'push' ? o : grade(dir, line, Number.isFinite(Number(l['actual'])) && l['actual'] != null ? Number(l['actual']) : null);
        out.push({ event, ts: Number(l['placedAt']) || 0, stat: String(l['source'] || ''), dir, line, book: String(l['bookLabel'] || l['book'] || ''), slip: false, outcome });
      }
    }
  }
  if (parlays && typeof parlays === 'object') {
    for (const [event, slips] of Object.entries(parlays as Record<string, unknown>)) {
      if (!Array.isArray(slips)) continue;
      for (const s of slips as Array<Record<string, unknown>>) {
        const legs = Array.isArray(s?.['legs']) ? s['legs'] as Array<Record<string, unknown>> : [];
        for (const l of legs) {
          if (!l || !same(String(l['fighter'] || ''), name)) continue;
          const stat = String(l['stat'] || '').toLowerCase();
          const line = Number(l['line']);
          if (!STAT_TYPES[stat] || !Number.isFinite(line)) continue;
          const dir = String(l['dir'] || '').toUpperCase() === 'UNDER' ? 'UNDER' : 'OVER';
          const book = String(l['book'] || '');
          out.push({ event, ts: Number(s['placedAt']) || 0, stat, dir, line, book: String(l['bookLabel'] || book), slip: true, outcome: grade(dir, line, resultFor(event, stat, book)) });
        }
      }
    }
  }
  out.sort((a, b) => b.ts - a.ts);
  return { bets: out, hit: out.filter(b => b.outcome === 'hit').length, miss: out.filter(b => b.outcome === 'miss').length, open: out.filter(b => b.outcome === 'open').length };
}
