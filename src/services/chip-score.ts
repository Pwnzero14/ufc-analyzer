// GLOW-UP 703 · CHIP SCORECARD
//
// The Best Picks rows carry a lot of chips (▲ HIGH LINE, 🏟 APEX, ⚠ PROJ SAYS, 🎙 ✓,
// 🔎 ✗, THIN OVER, ⬇ corr...). Each was added for a reason, and most were never graded
// on their own. This logs which chips each row carried while the board stood before
// the card (bp_chip_log_v1, one board per card per day, written by the laptop), and
// grades them once the card settles: legs that wore a chip against legs on the same
// side and stats that didn't. Each chip says which way it should point (a warning should
// mark legs that hit LESS), so the read can say whether it does its job.
//
// The chips are read off the row's own HTML, so the log is what the row showed, not a
// second derivation that can drift from it. Display and logging only: nothing here moves
// a lean, a rank or a confidence. Pure, so it can be checked without Chrome.
import { FDR_Q, upperTail } from './fdr.js';

export type ChipPol = 1 | -1 | 0;
export interface ChipDef {
  id: string;
  /** As the chip reads on the row. */
  label: string;
  /** Tested against the row's HTML. */
  re: RegExp;
  /** 1: should mark legs that hit more; -1: legs that hit less; 0: information. */
  pol: ChipPol;
  what: string;
}

export const BP_CHIP_DEFS: ChipDef[] = [
  { id: 'top', label: '★ TOP PICK', re: /class="bp-top-pick(?: qualified)?"/, pol: 1, what: '#1 in its column, at or above breakeven' },
  { id: 'noval', label: '−EV · NO TOP PICK', re: /class="bp-top-pick qualified is-noval"/, pol: -1, what: '#1 in its column, but nothing there clears breakeven' },
  { id: 'evhot', label: 'EV 10+', re: /^\s*<div class="best-pick-row[^"]*\bev-hot\b/, pol: 1, what: 'priced at EV +10% or more' },
  { id: 'negev', label: '−EV row', re: /^\s*<div class="best-pick-row[^"]*\bbp-weak\b/, pol: -1, what: 'priced below breakeven' },
  { id: 'highline', label: '▲ HIGH LINE', re: /class="bp-highline"/, pol: 1, what: 'an SS / R1 SS / TD under on the highest posted line' },
  { id: 'highalt', label: '▲ higher elsewhere', re: /class="bp-highline is-alt"/, pol: 0, what: 'another book posts a higher line for this under' },
  { id: 'apex', label: '🏟 APEX', re: /class="bp-apex"/, pol: -1, what: 'a TD / CTRL / FT under on a Meta APEX card' },
  { id: 'thinover', label: 'THIN OVER', re: /class="bp-thinover"/, pol: -1, what: 'an FP / SS / TD over below the confidence floor' },
  { id: 'weakover', label: '⚠ WEAK OVER', re: /class="bp-weakover"/, pol: -1, what: 'an FP / SS / TD over on a big dog, a line 10%+ above his last 5, or after a KO win' },
  { id: 'proj', label: '⚠ PROJ SAYS', re: /class="bp-proj-split/, pol: -1, what: "the pick's own projection sits on the other side of the line" },
  { id: 'rounds', label: '⚠ NEEDS ROUNDS', re: /class="bp-dur-split/, pol: -1, what: 'a volume over against a finisher' },
  { id: 'evsplit', label: 'LEAN ✓ · VALUE ✗', re: /class="bp-ev-split/, pol: -1, what: 'a Med or High tier pick priced at EV −3% or worse' },
  { id: 'suspect', label: '⚠ CHECK LINE', re: /class="bp-edge-suspect/, pol: -1, what: 'the projection is so far from the line it may be a data problem' },
  { id: 'thin', label: 'THIN', re: /class="bp-thin[" ]/, pol: -1, what: 'two or fewer UFC fights behind the averages' },
  { id: 'miss', label: '⚖ MISS', re: /bp-flag-miss/, pol: -1, what: 'he missed weight' },
  { id: 'news', label: '⚠ NEWS', re: /bp-flag-news/, pol: -1, what: 'injury or withdrawal news' },
  { id: 'inv', label: '⇅ CUT', re: /bp-flag-inv/, pol: -1, what: 'a higher-confidence read in this fight was cut for this one' },
  { id: 'corr', label: '⬇ corr', re: /class="best-pick-conflict"/, pol: -1, what: 'demoted: the opponent is picked the same way' },
  { id: 'corrpair', label: '↔ corr pair', re: /class="best-pick-conflict bp-corr-pair"/, pol: 0, what: 'a same-fight pair that rises together' },
  { id: 'samefight', label: '↔ SAME FIGHT', re: /class="bp-samefight"/, pol: 0, what: 'the other side of this fight is in the other column' },
  { id: 'dual', label: '⇄ DUAL', re: /class="bp-samefight bp-dual"/, pol: 0, what: 'this fighter is in the other column on another stat' },
  { id: 'shopwarn', label: '🏪 better elsewhere', re: /class="best-pick-lineshop warn/, pol: -1, what: 'another book posts a better number for this side' },
  { id: 'onlybook', label: '⚑ ONE BOOK ONLY', re: /class="bp-onlybook/, pol: 0, what: 'only one book takes this side' },
  { id: 'vintpos', label: 'line moved our way', re: /class="bp-vintage pos/, pol: 0, what: 'the line moved since it opened, to this side’s gain' },
  { id: 'vintneg', label: 'line moved against', re: /class="bp-vintage neg/, pol: 0, what: 'the line moved since it opened, against this side' },
  { id: 'now', label: 'BET NOW', re: /class="bp-timing now/, pol: 0, what: 'these lines usually move against this side later' },
  { id: 'wait', label: 'WAIT', re: /class="bp-timing wait/, pol: 0, what: 'these lines usually move toward this side later' },
  { id: 'stale', label: 'old line', re: /class="bp-age/, pol: 0, what: 'the book last posted this line 12h+ before' },
  { id: 'bdagree', label: '🎙 ✓', re: /class="bd-pick bd-(?:agree|backed)"/, pol: 1, what: 'the breakdowns lean this way too' },
  { id: 'bdagainst', label: '🎙 ✗', re: /class="bd-pick bd-against"/, pol: -1, what: 'the breakdowns lean the other way' },
  { id: 'bdsplit', label: '🎙 ⇅', re: /class="bd-pick bd-split"/, pol: 0, what: 'the breakdowns split on it' },
  { id: 'scagree', label: '🔎 ✓', re: /class="sc-pick sc-agree"/, pol: 1, what: 'a scout read agrees' },
  { id: 'scagainst', label: '🔎 ✗', re: /class="sc-pick sc-against"/, pol: -1, what: 'a scout read points the other way' },
  { id: 'you', label: 'YOU n/m', re: /class="bp-you/, pol: 0, what: 'your own record on this fighter and stat' },
  { id: 'placed', label: '● PLACED', re: /class="bp-placed/, pol: 0, what: 'you placed this leg' },
];
const DEF_BY_ID = new Map(BP_CHIP_DEFS.map(d => [d.id, d] as const));

/** The chip ids a rendered Best Picks row carries. */
export function chipIdsFromRowHtml(html: string): string[] {
  return BP_CHIP_DEFS.filter(d => d.re.test(html)).map(d => d.id);
}

export const CHIP_LOG_KEY = 'bp_chip_log_v1';
export interface ChipLogRow {
  /** fighter */ f: string;
  /** side */ d: 'over' | 'under';
  /** stat (lean source) */ s: string;
  /** line the row showed */ l: number | null;
  /** book key the row showed */ b: string | null;
  /** chip ids */ c: string[];
}
export interface ChipLogEntry { key: string; event: string; cardDate?: string; date: string; v: number; rows: ChipLogRow[] }

/** The log with this board in place of the same card-and-day's, newest first. */
export function mergeChipLog(current: unknown, entry: ChipLogEntry, max = 40): ChipLogEntry[] {
  const list = Array.isArray(current) ? (current as ChipLogEntry[]).filter(e => e && typeof e === 'object' && Array.isArray(e.rows)) : [];
  return [entry, ...list.filter(e => e.key !== entry.key)].slice(0, max);
}
/** A stable signature of a board's rows, to skip writing an unchanged board. */
export function chipRowsSig(rows: ChipLogRow[]): string {
  return rows.map(r => `${r.f}|${r.d}|${r.s}|${r.l ?? ''}|${r.b ?? ''}|${r.c.join(',')}`).join(';');
}

export interface ChipGraded { ek: string; row: ChipLogRow; hit: boolean }
export type ChipRead = 'THIN' | 'KEEP' | 'WATCH' | 'NOISE' | 'BACKWARDS' | 'SIGNAL';
export interface ChipStat {
  def: ChipDef;
  with: { h: number; n: number };
  /** Legs without the chip on the sides and stats it appeared on. */
  base: { h: number; n: number };
  /** Hit-rate gap in points, with minus without. */
  gap: number | null;
  z: number;
  /** Two-sided p of the gap. */
  p: number;
  cards: number;
  read: ChipRead;
}
export const CHIP_MIN_LEGS = 12;
/** About 35 chips are tested side by side, so a lone z bar would pass a few by luck:
 *  they're judged together, Benjamini–Hochberg at FDR_Q (the Challengers' luck gate). */
export const CHIP_FDR_Q = FDR_Q;
const NOISE_N = 40;

/** Every chip seen on a graded leg, against legs on the same side and stats without it. */
export function scoreChips(graded: ChipGraded[], minLegs = CHIP_MIN_LEGS): { stats: ChipStat[]; all: { h: number; n: number }; cards: number; unseen: ChipDef[] } {
  const rec = (xs: ChipGraded[]): { h: number; n: number } => ({ h: xs.filter(g => g.hit).length, n: xs.length });
  const stats: ChipStat[] = [];
  const seen = new Set<string>();
  for (const g of graded) for (const c of g.row.c) seen.add(c);
  for (const def of BP_CHIP_DEFS) {
    if (!seen.has(def.id)) continue;
    const w = graded.filter(g => g.row.c.includes(def.id));
    const sides = new Set(w.map(g => g.row.d)), statsOn = new Set(w.map(g => g.row.s));
    const b = graded.filter(g => !g.row.c.includes(def.id) && sides.has(g.row.d) && statsOn.has(g.row.s));
    const rw = rec(w), rb = rec(b);
    const pw = rw.n ? rw.h / rw.n : 0, pb = rb.n ? rb.h / rb.n : 0;
    const pool = (rw.h + rb.h) / Math.max(1, rw.n + rb.n);
    const se = Math.sqrt(pool * (1 - pool) * (1 / Math.max(1, rw.n) + 1 / Math.max(1, rb.n)));
    const z = se > 0 && rw.n && rb.n ? (pw - pb) / se : 0;
    const gap = rw.n && rb.n ? Math.round((pw - pb) * 100) : null;
    const read: ChipRead = rw.n < minLegs || rb.n < minLegs ? 'THIN' : 'WATCH';
    stats.push({ def, with: rw, base: rb, gap, z, p: 2 * upperTail(Math.abs(z)), cards: new Set(w.map(g => g.ek)).size, read });
  }
  // The luck gate over every chip with enough legs (two-sided: a chip can point either way).
  const ranked = stats.filter(x => x.read !== 'THIN').sort((a, b) => a.p - b.p);
  let k = 0;
  ranked.forEach((x, i) => { if (x.p <= ((i + 1) / ranked.length) * CHIP_FDR_Q) k = i + 1; });
  const pass = new Set(ranked.slice(0, k));
  for (const x of stats) {
    if (x.read === 'THIN') continue;
    if (pass.has(x)) x.read = x.def.pol === 0 ? 'SIGNAL' : x.def.pol * x.z > 0 ? 'KEEP' : 'BACKWARDS';
    else if (x.with.n >= NOISE_N && Math.abs(x.z) < 0.5) x.read = 'NOISE';
  }
  const order: Record<ChipRead, number> = { KEEP: 0, BACKWARDS: 1, SIGNAL: 2, WATCH: 3, NOISE: 4, THIN: 5 };
  stats.sort((a, b) => order[a.read] - order[b.read] || b.with.n - a.with.n);
  return { stats, all: rec(graded), cards: new Set(graded.map(g => g.ek)).size, unseen: BP_CHIP_DEFS.filter(d => !seen.has(d.id)) };
}

export function chipDef(id: string): ChipDef | undefined { return DEF_BY_ID.get(id); }
