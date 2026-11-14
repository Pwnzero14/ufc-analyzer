// ── PASS 798 · DK SGP FINDER ────────────────────────────────────────────────
// DraftKings same-game parlays on one fight: winner, method, a total-rounds
// window, each fighter's significant-strike ladder (35+, 40+ ...) and most
// significant strikes. Each fighter's fantasy predictor (fantasy-predictor.ts)
// already holds every ending (win or loss x KO/TKO, SUB or decision x round)
// with its chance from DK's Round and Method prices, and his expected strikes in
// each ending from his line pace, the winner's extra output, the finishing
// burst and his decision history. This plays the two fighters through the SAME
// fights: one ending, one minute inside its round (the length markets' shape),
// a pace factor the two share (0.27 correlation between the two fighters' paces
// across 824 stored UFC fights) and one each, then counts, scaled per ending to
// what landed in the backtest (SGP_SS_ADJ). Any combo's chance is the share of
// those fights where every leg lands.
//
// Pure functions only. Display: nothing here moves a pick.
import type { FpxResult } from './fantasy-predictor.js';
import type { LenDist } from './prob-engine.js';

export type SgpMethod = 'KO/TKO' | 'SUB' | 'DEC';
const METHODS: SgpMethod[] = ['KO/TKO', 'SUB', 'DEC'];

/** One fighter's side: his predictor result and how far one fight's pace strays (cv). */
export type SgpSide = { res: FpxResult; cv: number };

/** The simulated fights, one entry per fight. `meth` indexes METHODS. */
export type SgpSims = {
  n: number; rounds: number; maxMin: number;
  aWon: Uint8Array; meth: Uint8Array; round: Uint8Array; t: Float32Array; ssA: Uint16Array; ssB: Uint16Array;
};

/** Strikes per ending, scaled to what landed. Backtest (dev/sgp_backtest.mjs, 123
 *  fights on 26 cards with SS lines on both fighters): given the ending that
 *  happened, the predictor's strikes ran 15% high in decisions and 45% high in
 *  submission fights (grappling, slow on the feet); KOs were on target. Fitted on
 *  either half, the other half's ladder Brier fell (0.1414 -> 0.1365, 0.1634 ->
 *  0.1517). All-card fit DEC 0.854, KO 1.055, SUB 0.548; KO kept at 1. */
export const SGP_SS_ADJ: Record<SgpMethod, number> = { DEC: 0.85, 'KO/TKO': 1, SUB: 0.55 };

/** The two fighters' paces move together this much (log-pace correlation, 11-13 store). */
export const SGP_PACE_RHO = 0.27;
export const SGP_SIMS = 24000;

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function poisson(lam: number, rnd: () => number): number {
  if (!(lam > 0)) return 0;
  if (lam > 30) { const u = Math.max(1e-12, rnd()), v = rnd(); return Math.max(0, Math.round(lam + Math.sqrt(lam) * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v))); }
  const L = Math.exp(-lam); let k = 0, p = 1;
  do { k++; p *= rnd(); } while (p > L);
  return k - 1;
}
const gauss = (rnd: () => number): number => Math.sqrt(-2 * Math.log(Math.max(1e-12, rnd()))) * Math.cos(2 * Math.PI * rnd());

/** Play the fight `n` times from fighter A's ending table, B's strikes from the
 *  mirrored ending in his own table. Null when the tables don't line up. */
export function simulateSgp(a: SgpSide, b: SgpSide, d: LenDist, opts: { seed: number; n?: number; rho?: number }): SgpSims | null {
  const n = opts.n ?? SGP_SIMS, rho = Math.max(0, Math.min(0.9, opts.rho ?? SGP_PACE_RHO));
  const rounds = a.res.rounds;
  const ends = a.res.scenarios.filter(s => s.p > 0).map(s => ({ s, m: b.res.scenarios.find(x => x.won === !s.won && x.method === s.method && x.round === s.round) }));
  if (!ends.length || ends.some(e => !e.m)) return null;
  const tot = ends.reduce((x, e) => x + e.s.p, 0);
  if (!(tot > 0)) return null;
  const cum: number[] = []; let c = 0;
  for (const e of ends) { c += e.s.p / tot; cum.push(c); }
  // A minute inside each round, by the length markets' shape.
  const ptsOf: Array<Array<{ t: number; p: number }>> = Array.from({ length: rounds }, () => []);
  for (const x of d.pts) {
    if (x.dec) continue;
    const k = Math.min(rounds, Math.max(1, Math.ceil(x.t / 5))) - 1;
    ptsOf[k].push({ t: x.t, p: x.p });
  }
  const pm = ptsOf.map(ps => ps.reduce((x, y) => x + y.p, 0));
  const rnd = mulberry(opts.seed);
  const out: SgpSims = { n, rounds, maxMin: d.maxMin, aWon: new Uint8Array(n), meth: new Uint8Array(n), round: new Uint8Array(n), t: new Float32Array(n), ssA: new Uint16Array(n), ssB: new Uint16Array(n) };
  const sr = Math.sqrt(rho), si = Math.sqrt(1 - rho);
  for (let i = 0; i < n; i++) {
    const u = rnd(); let j = 0;
    while (j < cum.length - 1 && u > cum[j]) j++;
    const { s, m } = ends[j]!;
    let t = s.method === 'DEC' ? d.maxMin : s.t;
    const ps = s.method === 'DEC' ? null : ptsOf[s.round - 1];
    if (ps && ps.length && pm[s.round - 1] > 0) { let v = rnd() * pm[s.round - 1], k = 0; while (k < ps.length - 1 && v > ps[k].p) { v -= ps[k].p; k++; } t = ps[k].t; }
    const kA = s.t > 0 ? t / s.t : 1, kB = m!.t > 0 ? t / m!.t : 1;
    const zf = gauss(rnd), za = gauss(rnd), zb = gauss(rnd);
    const gA = Math.exp(a.cv * (sr * zf + si * za) - (a.cv * a.cv) / 2) * kA;
    const gB = Math.exp(b.cv * (sr * zf + si * zb) - (b.cv * b.cv) / 2) * kB;
    out.aWon[i] = s.won ? 1 : 0;
    out.meth[i] = METHODS.indexOf(s.method);
    out.round[i] = s.round;
    out.t[i] = t;
    const adj = SGP_SS_ADJ[s.method];
    out.ssA[i] = Math.min(65535, poisson(s.stats.ss * adj * gA, rnd));
    out.ssB[i] = Math.min(65535, poisson(m!.stats.ss * adj * gB, rnd));
  }
  return out;
}

/** An SGP's legs. Rounds are DK's Total Rounds: over 1.5 = still going at 7:30.
 *  `aMin`/`bMin` are ladder rungs (A lands at least that many). `most` is Most
 *  Significant Strikes (a tie loses). `distance` true = goes the distance. */
export type SgpLegs = { winner?: 'A' | 'B'; method?: SgpMethod; roundsOver?: number; roundsUnder?: number; aMin?: number; bMin?: number; most?: 'A' | 'B'; distance?: boolean };

export function sgpHit(s: SgpSims, i: number, L: SgpLegs): boolean {
  const aWon = s.aWon[i] === 1, t = s.t[i]!, meth = METHODS[s.meth[i]!];
  if (L.winner === 'A' && !aWon) return false;
  if (L.winner === 'B' && aWon) return false;
  if (L.method && meth !== L.method) return false;
  if (L.distance === true && meth !== 'DEC') return false;
  if (L.distance === false && meth === 'DEC') return false;
  if (L.roundsOver != null && !(t > L.roundsOver * 5)) return false;
  if (L.roundsUnder != null && !(t < L.roundsUnder * 5)) return false;
  if (L.aMin != null && s.ssA[i]! < L.aMin) return false;
  if (L.bMin != null && s.ssB[i]! < L.bMin) return false;
  if (L.most === 'A' && !(s.ssA[i]! > s.ssB[i]!)) return false;
  if (L.most === 'B' && !(s.ssB[i]! > s.ssA[i]!)) return false;
  return true;
}

/** Share of the simulated fights where every leg lands. */
export function sgpChance(s: SgpSims, L: SgpLegs): number {
  let h = 0;
  for (let i = 0; i < s.n; i++) if (sgpHit(s, i, L)) h++;
  return s.n ? h / s.n : 0;
}

/** American odds that break even at chance `p`. */
export function americanFair(p: number): number {
  const q = Math.min(0.995, Math.max(0.0005, p));
  return q >= 0.5 ? -Math.round((100 * q) / (1 - q)) : Math.round((100 * (1 - q)) / q);
}
/** Decimal payout (stake included) for American odds; null when unreadable. */
export function decimalOf(american: number): number | null {
  if (!Number.isFinite(american) || Math.abs(american) < 100) return null;
  return american > 0 ? 1 + american / 100 : 1 + 100 / Math.abs(american);
}
/** Expected return per 1 staked at chance `p` and the book's American price. */
export function sgpEv(p: number, american: number): number | null {
  const d = decimalOf(american);
  return d == null ? null : p * d - 1;
}

/** The highest ladder rung (multiples of 5, 10 and up) a fighter clears in at
 *  least `share` of the fights that meet `cond`; null with too few such fights. */
export function sgpRung(s: SgpSims, who: 'A' | 'B', cond: SgpLegs, share = SGP_RUNG_SHARE, minFights = 150): number | null {
  const xs: number[] = [];
  for (let i = 0; i < s.n; i++) if (sgpHit(s, i, cond)) xs.push(who === 'A' ? s.ssA[i]! : s.ssB[i]!);
  if (xs.length < minFights) return null;
  xs.sort((x, y) => x - y);
  const v = xs[Math.floor((1 - share) * xs.length)] ?? 0;
  const k = Math.floor(v / 5) * 5;
  return k >= 10 ? k : null;
}
/** A ladder leg should almost never be the one that breaks the slip. */
export const SGP_RUNG_SHARE = 0.8;

export type SgpIdea = { key: string; title: string; legs: SgpLegs; p: number; fair: number };

/** Shapes whose legs win the same way, per fighter who has a real chance:
 *  a decision with volume, a decision with the most strikes, an early KO, a KO
 *  after the opening minutes, a win past 7:30 with volume, a submission. Each
 *  ladder rung is the one he clears in 80% of those fights. Kept between 6% and
 *  75% to hit, likeliest first, at most `max`. */
export function sgpIdeas(s: SgpSims, max = 4): SgpIdea[] {
  const out: SgpIdea[] = [];
  const add = (key: string, title: string, legs: SgpLegs): void => {
    const p = sgpChance(s, legs);
    if (p >= SGP_IDEA_MIN && p <= SGP_IDEA_MAX) out.push({ key, title, legs, p, fair: americanFair(p) });
  };
  for (const W of ['A', 'B'] as const) {
    const pW = sgpChance(s, { winner: W });
    if (pW < 0.2) continue;
    const min = (cond: SgpLegs): Partial<SgpLegs> => { const k = sgpRung(s, W, cond); return k == null ? {} : W === 'A' ? { aMin: k } : { bMin: k }; };
    const dec: SgpLegs = { winner: W, method: 'DEC' };
    add(`${W}-dec-vol`, 'Wins a decision with volume', { ...dec, ...min(dec) });
    const pMost = sgpChance(s, { ...dec, most: W }) / Math.max(1e-9, sgpChance(s, dec));
    if (pMost >= 0.75) add(`${W}-dec-most`, 'Wins a decision and out-lands him', { ...dec, most: W });
    const ko1: SgpLegs = { winner: W, method: 'KO/TKO', roundsUnder: 1.5 };
    const r1 = min(ko1);
    add(`${W}-ko-early`, 'Early KO', { ...ko1, ...((r1.aMin ?? r1.bMin ?? 0) >= 15 ? r1 : {}) });
    const ko2: SgpLegs = { winner: W, method: 'KO/TKO', roundsOver: 0.5 };
    add(`${W}-ko-late`, 'KO after the opening minutes', { ...ko2, ...min(ko2) });
    const long: SgpLegs = { winner: W, roundsOver: 1.5 };
    add(`${W}-long-vol`, 'Wins a fight that gets past 7:30, with volume', { ...long, ...min(long) });
    const pSub = sgpChance(s, { winner: W, method: 'SUB' }) / Math.max(1e-9, pW);
    if (pSub >= 0.3) add(`${W}-sub`, 'Submission', { winner: W, method: 'SUB' });
  }
  // One idea per shape and fighter, likeliest first.
  return out.sort((x, y) => y.p - x.p).slice(0, max);
}
export const SGP_IDEA_MIN = 0.06;
export const SGP_IDEA_MAX = 0.75;

/** How often each fighter's own UFC fights fit the slip: the winner's fights that
 *  ended his way, and the other man's fights that ended the mirrored way. Rounds
 *  windows read from the fight's total time. Null side = no record. */
export type SgpHistFight = { result?: string | null; method?: string | null; timeSecs?: number | null; sigStr?: number | null; oppStats?: { sigStr?: number | null } | null };
export function sgpHistoryFit(L: SgpLegs, histA: SgpHistFight[] | null | undefined, histB: SgpHistFight[] | null | undefined): { a: { fit: number; of: number } | null; b: { fit: number; of: number } | null } {
  const methodOf = (m: string | null | undefined): SgpMethod | null => { const s = String(m || '').toUpperCase(); return s.startsWith('KO') || s.includes('DQ') ? 'KO/TKO' : s.startsWith('SUB') ? 'SUB' : s.includes('DEC') ? 'DEC' : null; };
  // From one fighter's own record: he is "me", the opponent is "them".
  const fits = (h: SgpHistFight, meA: boolean): boolean => {
    const won = h.result === 'win', lost = h.result === 'loss';
    if (!won && !lost) return false;
    const aWon = meA ? won : lost;
    const meth = methodOf(h.method), t = Number(h.timeSecs) / 60;
    if (!meth || !(t > 0)) return false;
    const mine = Number(h.sigStr), theirs = Number(h.oppStats?.sigStr);
    const ssA = meA ? mine : theirs, ssB = meA ? theirs : mine;
    if (L.winner === 'A' && !aWon) return false;
    if (L.winner === 'B' && aWon) return false;
    if (L.method && meth !== L.method) return false;
    if (L.distance === true && meth !== 'DEC') return false;
    if (L.distance === false && meth === 'DEC') return false;
    if (L.roundsOver != null && !(t > L.roundsOver * 5)) return false;
    if (L.roundsUnder != null && !(t < L.roundsUnder * 5)) return false;
    if ((L.aMin != null || L.most) && !Number.isFinite(ssA)) return false;
    if ((L.bMin != null || L.most) && !Number.isFinite(ssB)) return false;
    if (L.aMin != null && ssA < L.aMin) return false;
    if (L.bMin != null && ssB < L.bMin) return false;
    if (L.most === 'A' && !(ssA > ssB)) return false;
    if (L.most === 'B' && !(ssB > ssA)) return false;
    return true;
  };
  const side = (h: SgpHistFight[] | null | undefined, meA: boolean): { fit: number; of: number } | null => {
    const xs = (h || []).filter(x => x.result === 'win' || x.result === 'loss');
    return xs.length ? { fit: xs.filter(x => fits(x, meA)).length, of: xs.length } : null;
  };
  return { a: side(histA, true), b: side(histB, false) };
}

// ── PASS 803 · GRADING THE FINDER ───────────────────────────────────────────
// What really happened in one fight, from the settled archive rows: A won (1, 0
// or 0.5 for a draw), the method code (outcome-bets MTH: 1 KO, 2 SUB, 3-5 and 8
// decisions, 6 DQ, 7 no contest), the minutes it ran and each man's SS.
export type SgpActual = { aWon: number | null; meth: number | null; t: number | null; ssA: number | null; ssB: number | null };
const SGP_DEC_CODES = [3, 4, 5, 8];
/** One saved slip against the result, by the same rules as sgpHit: 'void' for a no
 *  contest, 'pending' while a leg it needs hasn't settled (unless another leg
 *  already lost). A draw loses a winner leg (DK's moneyline is 3-way). */
export function sgpGradeActual(L: SgpLegs, x: SgpActual): 'hit' | 'miss' | 'pending' | 'void' {
  if (x.meth === 7) return 'void';
  const legs: Array<boolean | null> = [];
  const dec = x.meth == null ? null : SGP_DEC_CODES.includes(x.meth);
  if (L.winner) legs.push(x.aWon == null ? null : L.winner === 'A' ? x.aWon === 1 : x.aWon === 0);
  if (L.method) legs.push(x.meth == null ? null : L.method === 'KO/TKO' ? x.meth === 1 || x.meth === 6 : L.method === 'SUB' ? x.meth === 2 : !!dec);
  if (L.distance != null) legs.push(dec == null ? null : L.distance === dec);
  if (L.roundsOver != null) legs.push(x.t == null ? null : x.t > L.roundsOver * 5);
  if (L.roundsUnder != null) legs.push(x.t == null ? null : x.t < L.roundsUnder * 5);
  if (L.aMin != null) legs.push(x.ssA == null ? null : x.ssA >= L.aMin);
  if (L.bMin != null) legs.push(x.ssB == null ? null : x.ssB >= L.bMin);
  if (L.most) legs.push(x.ssA == null || x.ssB == null ? null : L.most === 'A' ? x.ssA > x.ssB : x.ssB > x.ssA);
  if (legs.some(v => v === false)) return 'miss';
  if (!legs.length || legs.some(v => v == null)) return 'pending';
  return 'hit';
}
export type SgpReport = {
  n: number; hits: number; said: number;
  bands: Array<{ lo: number; hi: number; n: number; said: number; hit: number }>;
  priced: { n: number; hits: number; units: number; roi: number | null };
  brier: number | null; brierFlat: number | null;
};
/** Settled slips (hit / miss only) as a report: called vs landed by chance band, and
 *  one unit on every slip DK priced at DK's price. brierFlat is the score of calling
 *  every slip at the night's own hit rate, the bar the chances have to beat. */
export function sgpReport(rows: Array<{ p: number; am: number | null; out: 'hit' | 'miss' }>): SgpReport {
  const n = rows.length, hits = rows.filter(r => r.out === 'hit').length;
  const said = n ? rows.reduce((a, r) => a + r.p, 0) / n : 0;
  const edges = [0, 0.1, 0.2, 0.35, 0.5, 1.01];
  const bands = edges.slice(0, -1).map((lo, i) => {
    const hi = edges[i + 1]!, inB = rows.filter(r => r.p >= lo && r.p < hi);
    return { lo, hi: Math.min(hi, 1), n: inB.length, said: inB.length ? inB.reduce((a, r) => a + r.p, 0) / inB.length : 0, hit: inB.length ? inB.filter(r => r.out === 'hit').length / inB.length : 0 };
  }).filter(b => b.n);
  const pr = rows.filter(r => r.am != null && Math.abs(r.am) >= 100);
  let units = 0;
  for (const r of pr) { const d = decimalOf(r.am!); units += r.out === 'hit' && d ? d - 1 : -1; }
  const rate = n ? hits / n : 0;
  return {
    n, hits, said, bands,
    priced: { n: pr.length, hits: pr.filter(r => r.out === 'hit').length, units: Math.round(units * 100) / 100, roi: pr.length ? units / pr.length : null },
    brier: n ? rows.reduce((a, r) => a + (r.p - (r.out === 'hit' ? 1 : 0)) ** 2, 0) / n : null,
    brierFlat: n ? rows.reduce((a, r) => a + (rate - (r.out === 'hit' ? 1 : 0)) ** 2, 0) / n : null,
  };
}
