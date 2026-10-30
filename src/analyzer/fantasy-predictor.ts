// ── GLOW-UP 619 · FANTASY LINE PREDICTOR ────────────────────────────────────
// What a fighter's fantasy score should be, built from his OWN posted prop
// lines instead of his history. The SS, TD and CTRL lines are the books' read
// of his volume across every way the fight can go, so each line is turned into
// a per-minute pace over the fight-length distribution (the same DK markets the
// probability engine reads), then split between the wins and the losses (528's
// win/loss pace ratios, centred on this fight's win chance so the mix still
// averages to the line). Every ending (win or loss × KO/TKO, SUB or decision ×
// round) is then scored with each book's fantasy rules.
//
// Pure functions only. Display: nothing here moves a pick.
import { calcFPForPlatform, type HistoricalScoringPlatform } from './fantasy-scoring.js';
import { FANTASY_SCORING } from '../config/index.js';
import { expectedMinutes, normCdf, poissonAtLeast, simulateFP, winLossPace, WIN_PACE, type FighterRates, type LenDist } from './prob-engine.js';

/** A posted line and, when the book shows both prices, its de-vigged P(over). */
export type FpxLine = { line: number; book: string; pOver?: number | null };
export type FpxLines = { ss: FpxLine | null; td: FpxLine | null; ctrl: FpxLine | null };
/** Per-minute paces this fight's prop lines imply (ctrl in seconds). `src`
 *  says, per stat, whether the pace came from a line or the engine. */
export type FpxPace = { ss: number; nonSig: number; td: number; ctrlSec: number; kd: number; sub: number; src: { ss: string; td: string; ctrl: string } };
export type FpxStats = { ss: number; nonSig: number; td: number; ctrlSec: number; kd: number; sub: number };
export type FpxScenario = { key: string; won: boolean; method: 'KO/TKO' | 'SUB' | 'DEC'; round: number; t: number; p: number; stats: FpxStats; fp: { ud: number; pp: number } };
export type FpxSummary = { win: number; loss: number; all: number; ceiling: number; floorWin: number };
export type FpxResult = {
  pace: FpxPace; expMin: number; rounds: number; pWin: number; koShare: number; oppKoShare: number;
  scenarios: FpxScenario[]; ud: FpxSummary; pp: FpxSummary; pQuickR1: number;
  /** Median of 4,000 simulated fights at the line paces, per posted FP book. */
  sims: Array<{ platform: HistoricalScoringPlatform; line: number; median: number; p10: number; p90: number; pOver: number }>;
};

const clamp01 = (p: number): number => Math.min(0.97, Math.max(0.03, p));
function solve(f: (x: number) => number, target: number, lo: number, hi: number): number {
  // f increasing in x.
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) < target) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** The whole-fight count a line implies. Books build these lines as pace ×
 *  expected minutes (the line predictor matches their openers that way), so a
 *  line is read as his average count, shifted by its de-vigged price when the
 *  book shows both sides. SS / CTRL: near-normal around the line. TD: a
 *  Poisson whose P(≥ next whole number) is the price's chance, else 50%. */
export function impliedTotal(kind: 'ss' | 'td' | 'ctrl', l: FpxLine): number {
  const p = l.pOver != null && Number.isFinite(l.pOver) ? clamp01(l.pOver) : 0.5;
  if (kind === 'td') return solve(lam => poissonAtLeast(lam, Math.floor(l.line) + 1), p, 0.01, 20);
  if (p === 0.5) return l.line;
  // A fight's spread around its middle: Poisson noise plus ~45% pace spread.
  const sd = Math.sqrt(l.line + (0.45 * l.line) ** 2) || 1;
  return Math.max(0, l.line + sd * solve(normCdf, p, -4, 4));
}

/** Paces from the posted lines (count ÷ the markets' expected minutes); the
 *  engine's own pace stands in for a stat with no line. Non-sig strikes follow
 *  the SS line's scale. */
export function linePace(d: LenDist, r: FighterRates, lines: FpxLines): FpxPace {
  const E = Math.max(1, expectedMinutes(d));
  const ss = lines.ss ? impliedTotal('ss', lines.ss) / E : r.ss.perMin;
  const k = r.ss.perMin > 0 ? ss / r.ss.perMin : 1;
  const td = lines.td ? impliedTotal('td', lines.td) / E : r.td.perMin;
  const ctrlSec = lines.ctrl ? (impliedTotal('ctrl', lines.ctrl) * 60) / E : r.ctrlSecPerMin;
  const tag = (l: FpxLine | null): string => (l ? `${l.book} ${l.line}${l.pOver != null ? ` (${Math.round(l.pOver * 100)}% over)` : ''}` : 'engine pace');
  return { ss, nonSig: r.nonSigPerMin * Math.max(0.5, Math.min(2, k)), td, ctrlSec, kd: r.kd.perMin, sub: r.subPerMin, src: { ss: tag(lines.ss), td: tag(lines.td), ctrl: tag(lines.ctrl) } };
}

/** Expected stats for one ending at fight minute `t`. A KO/TKO win carries a
 *  knockdown half the time and the finishing submission is an attempt, the
 *  same rules the engine's FP simulation plays. */
export function scenarioStats(pace: FpxPace, t: number, won: boolean, method: 'KO/TKO' | 'SUB' | 'DEC', pWin: number): FpxStats {
  const wi = won ? 0 : 1;
  const fS = winLossPace(WIN_PACE.ss, pWin)[wi], fT = winLossPace(WIN_PACE.td, pWin)[wi], fC = winLossPace(WIN_PACE.ctrl, pWin)[wi];
  return {
    ss: pace.ss * t * fS,
    nonSig: pace.nonSig * t * fS,
    td: pace.td * t * fT,
    ctrlSec: pace.ctrlSec * t * fC,
    kd: pace.kd * t + (won && method === 'KO/TKO' ? 0.5 : 0),
    sub: pace.sub * t + (won && method === 'SUB' ? 1 : 0),
  };
}

/** Fantasy points for one ending, UD/Pick6/Betr scoring and PrizePicks'. The
 *  60-second R1 finish bonus is left out here (see pQuickR1). */
export function scenarioFp(s: FpxStats, won: boolean, method: string, round: number, t: number): { ud: number; pp: number } {
  const secs = Math.max(61, t * 60);
  const one = (pl: HistoricalScoringPlatform): number => calcFPForPlatform(pl, s.ss, s.ss + s.nonSig, s.ctrlSec, secs, s.kd, s.td, 0, s.sub, won, method, round);
  return { ud: one('underdog'), pp: one('prizepicks') };
}

export function predictFantasy(opts: { d: LenDist; r: FighterRates; lines: FpxLines; pWin: number; koShare: number; oppKoShare: number; fpLines: Array<{ platform: HistoricalScoringPlatform; line: number }>; seed: number }): FpxResult {
  const { d, r, pWin, koShare, oppKoShare } = opts;
  const rounds = Math.max(1, Math.round(d.maxMin / 5));
  const pace = linePace(d, r, opts.lines);
  // Finish mass and its mean minute, per round; the decision at full length.
  const mass = new Array<number>(rounds).fill(0), tSum = new Array<number>(rounds).fill(0);
  let pDec = 0, quick = 0;
  for (const x of d.pts) {
    if (x.dec) { pDec += x.p; continue; }
    const k = Math.min(rounds, Math.max(1, Math.ceil(x.t / 5))) - 1;
    mass[k] += x.p; tSum[k] += x.p * x.t;
    if (x.t <= 1) quick += x.p;
  }
  const pQuickR1 = mass[0] > 0 ? Math.min(1, quick / mass[0]) : 0;
  const scenarios: FpxScenario[] = [];
  const add = (won: boolean, method: 'KO/TKO' | 'SUB' | 'DEC', round: number, t: number, p: number): void => {
    const stats = scenarioStats(pace, t, won, method, pWin);
    scenarios.push({ key: `${won ? 'W' : 'L'}-${method}-${round}`, won, method, round, t, p, stats, fp: scenarioFp(stats, won, method, round, t) });
  };
  for (const won of [true, false]) {
    const pSide = won ? pWin : 1 - pWin;
    const ko = won ? koShare : oppKoShare;
    for (let k = 0; k < rounds; k++) {
      const t = mass[k] > 0 ? tSum[k] / mass[k] : k * 5 + 2.5;
      add(won, 'KO/TKO', k + 1, t, pSide * mass[k] * ko);
      add(won, 'SUB', k + 1, t, pSide * mass[k] * (1 - ko));
    }
    add(won, 'DEC', rounds, d.maxMin, pSide * pDec);
  }
  const summary = (pl: 'ud' | 'pp'): FpxSummary => {
    const bonus = pl === 'ud' ? FANTASY_SCORING.quickWinBonus * pQuickR1 : 0;
    const val = (s: FpxScenario): number => s.fp[pl] + (s.won && s.method !== 'DEC' && s.round === 1 ? bonus : 0);
    const avg = (xs: FpxScenario[]): number => { const w = xs.reduce((a, s) => a + s.p, 0); return w > 0 ? xs.reduce((a, s) => a + s.p * val(s), 0) / w : 0; };
    const wins = scenarios.filter(s => s.won), losses = scenarios.filter(s => !s.won);
    return { win: avg(wins), loss: avg(losses), all: avg(scenarios), ceiling: Math.max(...wins.map(s => s.fp[pl])), floorWin: Math.min(...wins.map(s => s.fp[pl])) };
  };
  // The fair line: the middle of whole simulated fights at these paces (the
  // scenario table is averages; a book's line sits at the middle outcome).
  const rLine: FighterRates = { ...r, ss: { ...r.ss, perMin: pace.ss }, td: { ...r.td, perMin: pace.td }, ctrlSecPerMin: pace.ctrlSec, nonSigPerMin: pace.nonSig };
  const sims = opts.fpLines.length ? simulateFP({ d, r: rLine, pWin, koShare, lines: opts.fpLines, seed: opts.seed, hw: pWin }) : [];
  return { pace, expMin: expectedMinutes(d), rounds, pWin, koShare, oppKoShare, scenarios, ud: summary('ud'), pp: summary('pp'), pQuickR1, sims };
}
