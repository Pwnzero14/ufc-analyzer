// GLOW-UP 704 · BASE RATE BENCHMARK
//
// On pick'em lines the under is the default winner: across the last cards the
// books' SS, TD, CTRL, FT and FP lines went under 57-68% of the time. So "the model
// hit 62%" says little on its own. This grades the model against two plain bars:
//
//   SIDE: on the legs it leans, against taking the under on every one of them. The
//         two agree on every under lean, so the gap comes only from its overs: an
//         over has to hit more than half the time to beat the under it replaced.
//   PICK: its under leans against every posted line's under on the same cards (the
//         median line across books), i.e. does it choose better unders than the pile.
//
// Display only. Pure, so it can be checked without Chrome.

export type BenchStat = 'fp' | 'ss' | 'ss_r1' | 'td' | 'ctrl' | 'ft';
export const BENCH_STATS: readonly BenchStat[] = ['fp', 'ss', 'ss_r1', 'td', 'ctrl', 'ft'];
export const BENCH_LABEL: Record<BenchStat | 'all', string> = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', ctrl: 'CTRL', ft: 'FT', all: 'ALL' };

/** A model read graded at its own line (lean 'none': the model had no side). */
export interface BenchLeg { ek: string; stat: BenchStat; lean: 'over' | 'under' | 'none'; line: number; res: number; /** 732: normalised fighter name */ f?: string }
/** A posted line on a graded card: the median across books, and the result. */
export interface BenchLine { ek: string; stat: BenchStat; line: number; res: number }
export interface Rec { h: number; n: number }
export type BenchRead = 'AHEAD' | 'BEHIND' | 'LEVEL' | 'THIN';
export interface BenchRow {
  stat: BenchStat | 'all';
  /** The model's leans, at their side. */ model: Rec;
  /** The same legs, always the under. */ under: Rec;
  overs: Rec;
  unders: Rec;
  /** Legs with no lean, taken under. */ none: Rec;
  /** Every posted line on the same cards, taken under. */ base: Rec;
  cards: number;
  /** Points, model minus always-under, on the legs it leans. */ side: number | null;
  /** Points, its under leans minus every line's under. */ pick: number | null;
  sideRead: BenchRead;
  pickRead: BenchRead;
}
export const BENCH_MIN = 10;
export const BENCH_Z = 1.64;

const rec = (h: number, n: number): Rec => ({ h, n });
const pct = (r: Rec): number => (r.n ? r.h / r.n : 0);

/** One row per stat and an ALL row, plus a per-card side record. */
export function benchScore(legs: BenchLeg[], lines: BenchLine[]): { rows: BenchRow[]; byCard: Map<string, { model: Rec; under: Rec; unders: Rec; base: Rec }> } {
  const row = (stat: BenchStat | 'all', L: BenchLeg[], B: BenchLine[]): BenchRow => {
    const leaned = L.filter(l => l.lean !== 'none');
    const hitOf = (l: BenchLeg): boolean => (l.lean === 'over' ? l.res > l.line : l.res < l.line);
    const model = rec(leaned.filter(hitOf).length, leaned.length);
    const under = rec(leaned.filter(l => l.res < l.line).length, leaned.length);
    const ov = leaned.filter(l => l.lean === 'over'), un = leaned.filter(l => l.lean === 'under');
    const overs = rec(ov.filter(l => l.res > l.line).length, ov.length);
    const unders = rec(un.filter(l => l.res < l.line).length, un.length);
    const no = L.filter(l => l.lean === 'none');
    const none = rec(no.filter(l => l.res < l.line).length, no.length);
    const base = rec(B.filter(b => b.res < b.line).length, B.length);
    // SIDE: the gap is only the overs, so ask whether they beat a coin.
    const zo = overs.n ? (overs.h - overs.n / 2) / Math.sqrt(overs.n / 4) : 0;
    const sideRead: BenchRead = overs.n < BENCH_MIN ? 'THIN' : zo >= BENCH_Z ? 'AHEAD' : zo <= -BENCH_Z ? 'BEHIND' : 'LEVEL';
    // PICK: its unders against the pile of lines (two proportions).
    const pool = (unders.h + base.h) / Math.max(1, unders.n + base.n);
    const se = Math.sqrt(pool * (1 - pool) * (1 / Math.max(1, unders.n) + 1 / Math.max(1, base.n)));
    const zp = se > 0 && unders.n && base.n ? (pct(unders) - pct(base)) / se : 0;
    const pickRead: BenchRead = unders.n < BENCH_MIN || base.n < BENCH_MIN ? 'THIN' : zp >= BENCH_Z ? 'AHEAD' : zp <= -BENCH_Z ? 'BEHIND' : 'LEVEL';
    return {
      stat, model, under, overs, unders, none, base,
      cards: new Set(L.map(l => l.ek)).size,
      side: model.n ? Math.round((pct(model) - pct(under)) * 100) : null,
      pick: unders.n && base.n ? Math.round((pct(unders) - pct(base)) * 100) : null,
      sideRead, pickRead,
    };
  };
  const rows: BenchRow[] = BENCH_STATS.map(s => row(s, legs.filter(l => l.stat === s), lines.filter(b => b.stat === s))).filter(r => r.model.n || r.none.n || r.base.n);
  rows.push(row('all', legs, lines));
  const byCard = new Map<string, { model: Rec; under: Rec; unders: Rec; base: Rec }>();
  for (const ek of new Set(legs.map(l => l.ek))) {
    const r = row('all', legs.filter(l => l.ek === ek), lines.filter(b => b.ek === ek));
    byCard.set(ek, { model: r.model, under: r.under, unders: r.unders, base: r.base });
  }
  return { rows, byCard };
}

/** The median of the posted lines (finite only), or NaN. */
export function medianLine(values: number[]): number {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// ── PASS 709 · BASE-RATE ALARM ─────────────────────────────────────────────────
// The benchmark lives in the Archive, so a stat going cold is easy to miss. The alarm
// raises a stat whose leans did worse than "always under" on the same legs on each of
// the newest ALARM_RUN graded cards. Only its overs can make that gap (the two agree on
// every under lean), so a raised stat is one whose overs lost on both cards. A card
// counts for a stat once it has ALARM_MIN_LEGS leaned legs there. Display only.
export const ALARM_RUN = 2;
export const ALARM_MIN_LEGS = 3;
export interface AlarmCard { ek: string; date: string; model: Rec; under: Rec; overs: Rec }
export interface BenchAlarm { stat: BenchStat; cards: AlarmCard[] }

/** Stats whose leans trailed always-under on each of the newest ALARM_RUN graded cards
 *  (the newest graded cards overall, so a stat with no recent leans can't raise). */
export function benchAlarms(legs: BenchLeg[], dates: Map<string, string>, run = ALARM_RUN, minLegs = ALARM_MIN_LEGS): BenchAlarm[] {
  const newest = [...new Set(legs.filter(l => l.lean !== 'none').map(l => l.ek))]
    .sort((a, b) => (dates.get(b) || '').localeCompare(dates.get(a) || ''))
    .slice(0, run);
  if (newest.length < run) return [];
  const out: BenchAlarm[] = [];
  for (const stat of BENCH_STATS) {
    const cards: AlarmCard[] = [];
    for (const ek of newest) {
      const L = legs.filter(l => l.ek === ek && l.stat === stat && l.lean !== 'none');
      if (L.length < minLegs) break;
      const ov = L.filter(l => l.lean === 'over');
      const model = rec(L.filter(l => (l.lean === 'over' ? l.res > l.line : l.res < l.line)).length, L.length);
      const under = rec(L.filter(l => l.res < l.line).length, L.length);
      if (model.h >= under.h) break;
      cards.push({ ek, date: dates.get(ek) || '', model, under, overs: rec(ov.filter(l => l.res > l.line).length, ov.length) });
    }
    if (cards.length === run) out.push({ stat, cards });
  }
  return out;
}
