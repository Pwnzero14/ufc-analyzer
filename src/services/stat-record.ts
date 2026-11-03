// 681 — STAT RECORD strip on Best Picks (audit S5).
//
// One line: how the model's calls have done on the last 10 graded cards, by stat and
// side (FP over, SS under …), so where to trust shows at a glance. The rows are the
// ones the v68 WIN % cells are fitted on: for each card, every fighter's lead lean as it
// last stood before the card, plus any other stat that led for him earlier that week
// (collapseSnapshotsByEvent), each graded on its line.
//
// Why these rows and not the board's own picks: tested 11-03 on 11 cards of Best Picks
// snapshots (the last 9 scored as the next card). A trailing 10-card record from these
// leans told where the next card's board picks would hit: cells at 60%+ on 8 or more
// calls hit 29 of 47 (62%), cells under 50% hit 15 of 35 (43%), in the same order on
// both halves (older 47% against 32%, newer 69% against 56%). The board's own trailing
// record did not (60% against 57%, and its older half went the other way).
// Display only: nothing here moves a pick. Pure, so it can be checked without Chrome.

export interface StatRecordRow { source: string; lean: string; isHit: boolean; day?: string }

export type StatRecordTier = 'trust' | 'mid' | 'weak' | 'thin';
export interface StatRecordCell { source: string; lean: 'over' | 'under'; hit: number; n: number; pct: number; tier: StatRecordTier }
export interface StatRecordStrip { cards: number; from: string; to: string; hit: number; n: number; cells: StatRecordCell[] }

/** Cards the strip looks back over. */
export const STAT_RECORD_CARDS = 10;
/** Calls a cell needs before its % is shown and coloured. */
export const STAT_RECORD_MIN_N = 8;
/** At or above: gold (trust). */
export const STAT_RECORD_TRUST = 60;
/** Below: grey (weak). */
export const STAT_RECORD_WEAK = 50;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The record by stat and side over the last `cards` card days in `rows`. Null when no
 *  row carries a card day. Strongest cells first; cells under the sample floor last. */
export function statRecordStrip(rows: StatRecordRow[] | null | undefined, cards = STAT_RECORD_CARDS): StatRecordStrip | null {
  if (!Array.isArray(rows)) return null;
  const dated = rows.filter(r => r && DAY_RE.test(String(r.day || '')) && (r.lean === 'over' || r.lean === 'under'));
  const days = [...new Set(dated.map(r => String(r.day)))].sort().slice(-Math.max(1, cards));
  if (!days.length) return null;
  const keep = new Set(days);
  const tally = new Map<string, { source: string; lean: 'over' | 'under'; hit: number; n: number }>();
  let hit = 0, n = 0;
  for (const r of dated) {
    if (!keep.has(String(r.day))) continue;
    const source = String(r.source || 'fp').toLowerCase();
    const lean = r.lean as 'over' | 'under';
    const k = `${source}|${lean}`;
    const c = tally.get(k) || { source, lean, hit: 0, n: 0 };
    c.n++; n++;
    if (r.isHit) { c.hit++; hit++; }
    tally.set(k, c);
  }
  const cells: StatRecordCell[] = [...tally.values()].map(c => {
    const pct = Math.round(c.hit / c.n * 100);
    const tier: StatRecordTier = c.n < STAT_RECORD_MIN_N ? 'thin' : pct >= STAT_RECORD_TRUST ? 'trust' : pct < STAT_RECORD_WEAK ? 'weak' : 'mid';
    return { ...c, pct, tier };
  });
  cells.sort((a, b) => {
    const ta = a.tier === 'thin' ? 1 : 0, tb = b.tier === 'thin' ? 1 : 0;
    if (ta !== tb) return ta - tb;
    if (ta) return b.n - a.n || b.pct - a.pct;
    return b.pct - a.pct || b.n - a.n;
  });
  return { cards: days.length, from: days[0], to: days[days.length - 1], hit, n, cells };
}
