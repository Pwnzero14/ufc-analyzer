// ── GLOW-UP 509 · PROBABILITY ENGINE (second opinion) ───────────────────────
// Turns a fight-length distribution and per-minute rates into the probability a
// line goes OVER — the number a pick'em entry is actually priced against —
// instead of comparing an average to the line.
//
//   SS total / R1 SS : pace × minutes, mixed over the length distribution, with
//                      a pace-uncertainty term (Normal approximation).
//   TD / KD          : Poisson counts mixed over the length distribution, so
//                      P(≥1) and P(≥2) are exact for 0.5 / 1.5 lines.
//   FP               : seeded Monte Carlo of whole fights (length, winner,
//                      method, round, stats) scored with each book's rules.
//
// Pure functions only — no DOM, no storage, no lean logic. The analyzer feeds it
// data and renders the result next to the leans; nothing here moves a pick.
import type { FightResult, OppFightResult } from '../types/index.js';
import { calcFPForPlatform, type HistoricalScoringPlatform } from './fantasy-scoring.js';

/** One point of the fight-length distribution: the fight ends at minute `t`
 *  with probability `p`; `dec` marks the decision mass at the full length. */
export type LenPoint = { t: number; p: number; dec: boolean };
export type LenDist = { maxMin: number; pts: LenPoint[]; source: 'dk-minute' | 'dk-ladder' | 'dk-markets' | 'history' };

/** A per-minute rate with how far one fight's pace strays from it (cv) and how
 *  many fights it rests on. */
export type Rate = { perMin: number; cv: number; n: number };
export type FighterRates = { ss: Rate; ssR1: Rate; ssLate: Rate; td: Rate; kd: Rate; ctrlSecPerMin: number; nonSigPerMin: number; subPerMin: number };
export type League = { ss: number; ssR1: number; td: number; kd: number };

// ── maths ───────────────────────────────────────────────────────────────────
function erf(x: number): number {
  // Abramowitz–Stegun 7.1.26 (|error| < 1.5e-7)
  const s = x < 0 ? -1 : 1; const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}
export const normCdf = (z: number): number => 0.5 * (1 + erf(z / Math.SQRT2));
/** P(N ≥ k) for N ~ Poisson(λ). */
export function poissonAtLeast(lambda: number, k: number): number {
  if (k <= 0) return 1;
  if (!(lambda > 0)) return 0;
  let term = Math.exp(-lambda), cdf = term;
  for (let i = 1; i < k; i++) { term *= lambda / i; cdf += term; }
  return Math.max(0, Math.min(1, 1 - cdf));
}

// ── fight length ────────────────────────────────────────────────────────────
/** From DK's Time-of-Finish minute buckets (conditional on a finish) and P(decision). */
export function lenFromMinuteBuckets(shape: Array<{ start: number; p: number }>, pDecision: number, maxRounds: number): LenDist {
  const maxMin = maxRounds * 5;
  const pts: LenPoint[] = shape.filter(b => b.start < maxMin).map(b => ({ t: Math.min(maxMin, b.start + 0.5), p: b.p * (1 - pDecision), dec: false }));
  pts.push({ t: maxMin, p: pDecision, dec: true });
  return normalise({ maxMin, pts, source: 'dk-minute' });
}
/** From DK's round-start ladder: P(reach round r) for r = 1..maxRounds, finishes
 *  spread uniformly over each round (half-minute steps), decision at full length. */
export function lenFromLadder(reach: number[], pDecision: number, maxRounds: number): LenDist {
  const maxMin = maxRounds * 5;
  const pts: LenPoint[] = [];
  for (let r = 1; r <= maxRounds; r++) {
    const next = r < maxRounds ? reach[r] : pDecision;
    const inRound = Math.max(0, reach[r - 1] - next);
    for (let k = 0; k < 10; k++) pts.push({ t: (r - 1) * 5 + 0.25 + k * 0.5, p: inRound / 10, dec: false });
  }
  pts.push({ t: maxMin, p: pDecision, dec: true });
  return normalise({ maxMin, pts, source: 'dk-ladder' });
}
/** GLOW-UP 518 — every DK fight-length market at once. `anchors` are points on
 *  the survival curve: P(fight still going at t minutes) — start-round N at
 *  t = 5(N−1), Total Rounds over N.5 at t = 5·N.5 — plus P(decision) at full
 *  length. Made monotone, then the finish mass between neighbouring anchors is
 *  spread over that stretch: by DK's Time-of-Finish shape when it is posted,
 *  evenly otherwise. */
export function lenFromSurvival(anchors: Array<{ t: number; s: number }>, pDecision: number, maxRounds: number, shape?: Array<{ start: number; p: number }> | null): LenDist {
  const maxMin = maxRounds * 5;
  const pts0 = anchors.filter(a => a.t > 0 && a.t < maxMin && Number.isFinite(a.s)).sort((a, b) => a.t - b.t);
  // Average anchors that share a time (two books' worth of the same point).
  const merged: Array<{ t: number; s: number }> = [];
  for (const a of pts0) { const last = merged[merged.length - 1]; if (last && Math.abs(last.t - a.t) < 1e-6) last.s = (last.s + a.s) / 2; else merged.push({ ...a }); }
  const curve = [{ t: 0, s: 1 }, ...merged, { t: maxMin, s: pDecision }];
  // Pool-adjacent-violators: a survival curve can only fall.
  const blocks = curve.map(c => ({ ts: [c.t], s: c.s, w: 1 }));
  for (let i = 1; i < blocks.length; i++) {
    let j = i;
    while (j > 0 && blocks[j].s > blocks[j - 1].s) {
      const a = blocks[j - 1], b = blocks[j];
      blocks.splice(j - 1, 2, { ts: [...a.ts, ...b.ts], s: (a.s * a.w + b.s * b.w) / (a.w + b.w), w: a.w + b.w });
      j--;
    }
    i = j;
  }
  const mono: Array<{ t: number; s: number }> = [];
  for (const b of blocks) for (const t of b.ts) mono.push({ t, s: b.s });
  mono[0].s = 1;
  const dec = Math.max(0, Math.min(mono[mono.length - 1].s, pDecision));
  const pts: LenPoint[] = [];
  for (let i = 0; i < mono.length - 1; i++) {
    const t0 = mono[i].t, t1 = mono[i + 1].t;
    const mass = Math.max(0, mono[i].s - (i + 1 === mono.length - 1 ? dec : mono[i + 1].s));
    if (!(mass > 0) || !(t1 > t0)) continue;
    const steps = Math.max(1, Math.round((t1 - t0) * 2));
    const ws: number[] = [];
    for (let k = 0; k < steps; k++) {
      const tm = t0 + (k + 0.5) * (t1 - t0) / steps;
      const b = shape?.find(x => tm >= x.start && tm < x.start + 1);
      ws.push(shape && shape.length ? Math.max(1e-4, b?.p ?? 1e-4) : 1);
    }
    const wSum = ws.reduce((a, x) => a + x, 0);
    for (let k = 0; k < steps; k++) pts.push({ t: t0 + (k + 0.5) * (t1 - t0) / steps, p: mass * ws[k] / wSum, dec: false });
  }
  pts.push({ t: maxMin, p: dec, dec: true });
  return normalise({ maxMin, pts, source: 'dk-markets' });
}
/** Fallback: both fighters' past fight lengths, pooled. A fight that ran its full
 *  scheduled length counts as a decision at this card's full length. */
export function lenFromHistory(minutes: number[], maxRounds: number): LenDist | null {
  const maxMin = maxRounds * 5;
  const ok = minutes.filter(m => Number.isFinite(m) && m > 0);
  if (ok.length < 4) return null;
  const pts: LenPoint[] = ok.map(m => (m >= 14.95 ? { t: maxMin, p: 1, dec: true } : { t: Math.min(m, maxMin), p: 1, dec: false }));
  return normalise({ maxMin, pts, source: 'history' });
}
function normalise(d: LenDist): LenDist {
  const s = d.pts.reduce((a, x) => a + x.p, 0);
  return s > 0 ? { ...d, pts: d.pts.map(x => ({ ...x, p: x.p / s })) } : d;
}
export const expectedMinutes = (d: LenDist): number => d.pts.reduce((a, x) => a + x.p * x.t, 0);
export const pDecisionOf = (d: LenDist): number => d.pts.filter(x => x.dec).reduce((a, x) => a + x.p, 0);

// ── rates ───────────────────────────────────────────────────────────────────
type PaceSample = { v: number; min: number; w?: number };
/** GLOW-UP 516 — tunables the Engine Backtest searches per stat.
 *  halfLife: fights until a result counts half (Infinity = whole record equal).
 *  oppExp: how much of the opponent's allowed-vs-league ratio is applied (0.5 = sqrt).
 *  shrinkK: league-pace fights mixed in (higher = more pull to the league). */
export type EngineTune = { halfLife: number; oppExp: number; shrinkK: number; r1Split?: number; standAdj?: number; oppMin?: number };
export const DEFAULT_TUNE: EngineTune = { halfLife: Infinity, oppExp: 0.5, shrinkK: 3, r1Split: 0, standAdj: 0, oppMin: 0 };
/** GLOW-UP 520 — how much of THIS fight should be spent in control (either way)
 *  against how much of this fighter's past fights were. Both fighters' own
 *  control rates set this fight's expectation; his record (his control plus
 *  control against him) sets his baseline. More standing time = more striking
 *  minutes. Bounded 0.8–1.25. */
export function standingFactor(own: FightResult[], oppOwn: FightResult[] | null): number {
  const tm = (xs: FightResult[]): number => xs.reduce((a, x) => a + mins(x.timeSecs), 0);
  const o = own.filter(x => mins(x.timeSecs) > 0);
  const p = (oppOwn || []).filter(x => mins(x.timeSecs) > 0);
  if (o.length < 3 || p.length < 3) return 1;
  const ownMin = tm(o), oppMin = tm(p);
  const histShare = o.reduce((a, x) => a + (Number(x.ctrlSecs) || 0) + (Number(x.oppStats?.ctrlSecs) || 0), 0) / 60 / ownMin;
  const expShare = (o.reduce((a, x) => a + (Number(x.ctrlSecs) || 0), 0) / 60 / ownMin) + (p.reduce((a, x) => a + (Number(x.ctrlSecs) || 0), 0) / 60 / oppMin);
  const f = (1 - Math.min(0.9, expShare)) / Math.max(0.1, 1 - Math.min(0.9, histShare));
  return Math.max(0.8, Math.min(1.25, f));
}
/** Shrunk per-minute rate: the fighter's total over total minutes, with `k`
 *  average-length fights of league pace mixed in so a thin record cannot claim
 *  its extremes. cv from the spread of single-fight paces, shrunk toward 0.45. */
function shrunkRate(samples: PaceSample[], league: number, k = 3, avgMin = 11): Rate {
  const used = samples.filter(s => s.min >= 1 && Number.isFinite(s.v) && s.v >= 0);
  const tot = used.reduce((a, s) => a + s.v * (s.w ?? 1), 0), mins = used.reduce((a, s) => a + s.min * (s.w ?? 1), 0);
  const perMin = (tot + k * avgMin * league) / (mins + k * avgMin);
  const paces = used.filter(s => s.min >= 3).map(s => s.v / s.min);
  let cv = 0.45;
  if (paces.length >= 3 && perMin > 0) {
    const m = paces.reduce((a, x) => a + x, 0) / paces.length;
    const sd = Math.sqrt(paces.reduce((a, x) => a + (x - m) ** 2, 0) / (paces.length - 1));
    const raw = m > 0 ? sd / m : 0.45;
    cv = Math.min(0.9, Math.max(0.2, (raw * paces.length + 0.45 * 3) / (paces.length + 3)));
  }
  return { perMin, cv, n: used.length };
}
const mins = (secs: number | null | undefined): number => (Number(secs) > 0 ? Number(secs) / 60 : 0);

/** The fighter's own rates, adjusted by what this opponent allows: the
 *  opponent's allowed pace relative to the league, square-rooted (half the
 *  opponent's effect — both records are noisy). */
export function ratesFor(hist: FightResult[], oppAllowed: OppFightResult[] | null, league: League, tune: EngineTune = DEFAULT_TUNE, oppOwn: FightResult[] | null = null): FighterRates {
  const dOf = (x: FightResult): number => { const t = Date.parse(String((x as { date?: string | null }).date ?? '').replace(/\./g, '')); return Number.isFinite(t) ? t : 0; };
  // Newest first, so index = fights ago for the recency weight.
  const h = hist.filter(x => mins(x.timeSecs) > 0).slice().sort((a, b) => dOf(b) - dOf(a));
  const wOf = (i: number): number => (Number.isFinite(tune.halfLife) ? Math.pow(0.5, i / tune.halfLife) : 1);
  const K = tune.shrinkK;
  const ss = shrunkRate(h.map((x, i) => ({ v: Number(x.sigStr) || 0, min: mins(x.timeSecs), w: wOf(i) })), league.ss, K);
  const ssR1 = shrunkRate(h.map((x, i) => ({ x, i })).filter(o => o.x.sigStrR1 != null).map(o => ({ v: Number(o.x.sigStrR1) || 0, min: Math.min(5, mins(o.x.timeSecs)), w: wOf(o.i) })), league.ssR1, K, 5);
  // 520 — pace AFTER round 1 (total minus round 1, over the minutes past 5).
  const lateS = h.map((x, i) => ({ x, i })).filter(o => o.x.sigStrR1 != null && mins(o.x.timeSecs) > 6).map(o => ({ v: Math.max(0, (Number(o.x.sigStr) || 0) - (Number(o.x.sigStrR1) || 0)), min: mins(o.x.timeSecs) - 5, w: wOf(o.i) }));
  const ssLate = lateS.length >= 2 ? shrunkRate(lateS, league.ss, K) : { ...ss };
  const td = shrunkRate(h.map(x => ({ v: Number(x.td) || 0, min: mins(x.timeSecs) })), league.td);
  const kd = shrunkRate(h.map(x => ({ v: Number(x.kd) || 0, min: mins(x.timeSecs) })), league.kd, 5);
  const totMin = h.reduce((a, x) => a + mins(x.timeSecs), 0) || 1;
  const ctrlSecPerMin = h.reduce((a, x) => a + (Number(x.ctrlSecs) || 0), 0) / totMin;
  const nonSigPerMin = h.reduce((a, x) => a + Math.max(0, (Number(x.totStr) || 0) - (Number(x.sigStr) || 0)), 0) / totMin;
  const subPerMin = h.reduce((a, x) => a + (Number(x.sub) || 0), 0) / totMin;
  if (oppAllowed && oppAllowed.length) {
    // 521 — `oppMin`: count only the opponent's fights that lasted this many
    // minutes. A KO artist's quick finishes leave his opponents almost no output,
    // which reads as elite defence it isn't.
    const o = oppAllowed.filter(x => mins((x as { timeSecs?: number | null }).timeSecs) > Math.max(0, tune.oppMin ?? 0));
    const om = (x: OppFightResult): number => mins((x as { timeSecs?: number | null }).timeSecs);
    const adj = (r: Rate, allowed: Rate, lg: number): Rate => (lg > 0 && allowed.n >= 2 ? { ...r, perMin: r.perMin * Math.pow(allowed.perMin / lg, tune.oppExp) } : r);
    Object.assign(ss, adj(ss, shrunkRate(o.map(x => ({ v: Number(x.sigStr) || 0, min: om(x) })), league.ss), league.ss));
    Object.assign(ssR1, adj(ssR1, shrunkRate(o.filter(x => x.sigStrR1 != null).map(x => ({ v: Number(x.sigStrR1) || 0, min: Math.min(5, om(x)) })), league.ssR1, 3, 5), league.ssR1));
    Object.assign(ssLate, adj(ssLate, shrunkRate(o.map(x => ({ v: Number(x.sigStr) || 0, min: om(x) })), league.ss), league.ss));
    Object.assign(td, adj(td, shrunkRate(o.map(x => ({ v: Number(x.td) || 0, min: om(x) })), league.td), league.td));
    Object.assign(kd, adj(kd, shrunkRate(o.map(x => ({ v: Number(x.kd) || 0, min: om(x) })), league.kd, 5), league.kd));
  }
  if (tune.standAdj) {
    const sf = standingFactor(h, oppOwn);
    for (const r of [ss, ssR1, ssLate]) r.perMin *= sf;
  }
  return { ss, ssR1, ssLate, td, kd, ctrlSecPerMin, nonSigPerMin, subPerMin };
}

// ── probabilities ───────────────────────────────────────────────────────────
/** P(count > line) for a volume stat, mixed over the length distribution.
 *  Mean pace·t; variance = Poisson noise + (cv·mean)² pace uncertainty. */
export function probOverVolume(d: LenDist, r: Rate, line: number, r1 = false, sdMul = 1, late?: Rate): { pOver: number; mean: number } {
  let p = 0, mean = 0;
  const cut = Math.floor(line) + 0.5; // a .5 line: over means ≥ ceil(line)
  for (const x of d.pts) {
    if (late && !r1) {
      // 520 — round 1 at the round-1 pace (r), the rest at the later pace.
      const m1 = r.perMin * Math.min(5, x.t), m2 = late.perMin * Math.max(0, x.t - 5), m = m1 + m2;
      mean += x.p * m;
      const sd = (Math.sqrt(m + (r.cv * m1) ** 2 + (late.cv * m2) ** 2 + r.cv * m1 * late.cv * m2) || 1e-6) * sdMul;
      p += x.p * (1 - normCdf((cut - m) / sd));
      continue;
    }
    const t = r1 ? Math.min(5, x.t) : x.t;
    const m = r.perMin * t;
    mean += x.p * m;
    const sd = (Math.sqrt(m + (r.cv * m) ** 2) || 1e-6) * sdMul;
    p += x.p * (1 - normCdf((cut - m) / sd));
  }
  return { pOver: Math.max(0, Math.min(1, p)), mean };
}
/** P(count ≥ k) for TD / KD, Poisson mixed over the length distribution. */
export function probAtLeastCount(d: LenDist, r: Rate, k: number): { p: number; mean: number } {
  let p = 0, mean = 0;
  for (const x of d.pts) { const lam = r.perMin * x.t; mean += x.p * lam; p += x.p * poissonAtLeast(lam, k); }
  return { p: Math.max(0, Math.min(1, p)), mean };
}

// ── FP simulation ───────────────────────────────────────────────────────────
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function seedOf(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function poissonDraw(lam: number, rnd: () => number): number {
  if (!(lam > 0)) return 0;
  if (lam > 30) return Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss(rnd)));
  const L = Math.exp(-lam); let k = 0, p = 1;
  do { k++; p *= rnd(); } while (p > L);
  return k - 1;
}
function gauss(rnd: () => number): number { const u = Math.max(1e-12, rnd()), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

export type FpSim = { platform: HistoricalScoringPlatform; line: number; pOver: number; median: number; p10: number; p90: number };
/** GLOW-UP 528 — a fighter's pace in fights he wins against fights he loses
 *  (same fighter, UFCStats cache, 2026-10-02: 212 fighters with 2+ of each).
 *  Winners land ~1.45× the strikes and ~2× the takedowns and control. */
export const WIN_PACE = { ss: 1.45, td: 2.1, ctrl: 2.0 };
/** [win, loss] pace multipliers for ratio `R`, centred on his record: `hw` is
 *  his past win share, so his usual mix of wins and losses still averages ×1. */
export function winLossPace(R: number, hw: number): [number, number] {
  const h = Math.max(0.05, Math.min(0.95, hw));
  const fL = 1 / (h * R + 1 - h);
  return [R * fL, fL];
}
/** Simulate `n` fights: length from `d`; the fighter wins with `pWin`; a finish
 *  before the full length is the winner's KO or SUB (the fighter's own finish
 *  mix when he wins); stats accrue at a pace scaled by one shared per-fight
 *  factor (a fast fight is fast across stats). Each book's FP rules score it.
 *  528 — with `hw` (his past win share) the pace also follows the result: more
 *  strikes, takedowns and control in the wins, fewer in the losses. */
export function simulateFP(opts: { d: LenDist; r: FighterRates; pWin: number; koShare: number; lines: Array<{ platform: HistoricalScoringPlatform; line: number }>; seed: number; n?: number; hw?: number }): FpSim[] {
  const n = opts.n ?? 4000;
  const rnd = mulberry32(opts.seed);
  const cum: number[] = []; let c = 0;
  for (const x of opts.d.pts) { c += x.p; cum.push(c); }
  const scores = new Map<HistoricalScoringPlatform, number[]>(opts.lines.map(l => [l.platform, []]));
  const even: [number, number] = [1, 1];
  const fS = opts.hw != null ? winLossPace(WIN_PACE.ss, opts.hw) : even, fT = opts.hw != null ? winLossPace(WIN_PACE.td, opts.hw) : even, fC = opts.hw != null ? winLossPace(WIN_PACE.ctrl, opts.hw) : even;
  for (let i = 0; i < n; i++) {
    const u = rnd() * c; let j = 0; while (j < cum.length - 1 && cum[j] < u) j++;
    const pt = opts.d.pts[j];
    const t = pt.t;
    const won = rnd() < opts.pWin;
    const method = pt.dec ? 'U-DEC' : (won ? (rnd() < opts.koShare ? 'KO/TKO' : 'SUB') : 'KO/TKO');
    const round = pt.dec ? Math.round(opts.d.maxMin / 5) : Math.max(1, Math.ceil(t / 5));
    const g = Math.exp(gauss(rnd) * opts.r.ss.cv - (opts.r.ss.cv ** 2) / 2); // shared pace factor, mean 1
    const wi = won ? 0 : 1;
    const ss = poissonDraw(opts.r.ss.perMin * t * g * fS[wi], rnd);
    const nonSig = poissonDraw(opts.r.nonSigPerMin * t * g * fS[wi], rnd);
    const td = poissonDraw(opts.r.td.perMin * t * g * fT[wi], rnd);
    const kd = poissonDraw(opts.r.kd.perMin * t * g, rnd) + (won && method === 'KO/TKO' && rnd() < 0.5 ? 1 : 0);
    const sub = poissonDraw(opts.r.subPerMin * t * g, rnd);
    const ctrl = Math.max(0, opts.r.ctrlSecPerMin * t * g * fC[wi]);
    for (const l of opts.lines) {
      scores.get(l.platform)!.push(calcFPForPlatform(l.platform, ss, ss + nonSig, ctrl, t * 60, kd, td, 0, sub, won, method, round));
    }
  }
  return opts.lines.map(l => {
    const s = scores.get(l.platform)!.slice().sort((a, b) => a - b);
    const q = (f: number): number => s[Math.min(s.length - 1, Math.floor(f * s.length))];
    return { platform: l.platform, line: l.line, pOver: s.filter(v => v > l.line).length / s.length, median: q(0.5), p10: q(0.1), p90: q(0.9) };
  });
}

// ── GLOW-UP 512 · same-fight joint simulation ───────────────────────────────
// Both fighters of ONE fight played out together: one length, one winner, one
// method, and a shared fight-pace factor (each fighter's pace = 60% fight, 80%
// own noise in log space, variance kept at cv²). Each leg is graded off the same
// simulated fight, so legs tied through length or the winner move together.
export type JointLeg = { who: 0 | 1; stat: 'fp' | 'ss' | 'ss_r1' | 'td' | 'kd' | 'ctrl' | 'ft' | 'ko' | 'sub' | 'res'; dir: 'over' | 'under'; line: number; platform?: HistoricalScoringPlatform; res?: JointRes };
/** 699: a result bet read straight off the simulated fight (1 = it cashes): his
 *  win, a win inside the distance / by decision / by KO or SUB, in a set of rounds
 *  (0 = the decision), inside 60 seconds, the fight going the distance, or him
 *  out-landing (SS) / out-wrestling (TD) the other man. */
export type JointRes = { kind: 'win' | 'itd' | 'dec' | 'ko' | 'sub' | 'g60' | 'fg60' | 'fend' | 'gtd' | 'most_ss' | 'most_td'; rounds?: number[]; /** 751: the fight's minutes must be under `tMax` / over `tMin` (win + total rounds). */ tMax?: number; tMin?: number; /** 771: a fight-level finish ('fend') by this method only. */ how?: 'ko' | 'sub' };
type JointOpts = { d: LenDist; r: [FighterRates, FighterRates]; pWinA: number; koShare: [number, number]; hw?: [number, number]; fin?: { boost?: number; koTd?: number; subSs?: number };
  /** 694: a fixed table of endings (winner, method, round; DEC = the full length)
   *  to draw from instead of length × win chance × KO share, so the Scenario dial
   *  plays the same odds as the fantasy predictor (DK method / round prices, else
   *  the fight-time line). A finish's minute comes from `d` inside that round. */
  ends?: JointEnd[];
  /** 866: each fighter's expected non-sig strikes for his SS, his control, the
   *  control the other man has on him, the minutes and his takedowns (the
   *  fantasy predictor's nonSigExpected). Missing = his flat per-minute pace. */
  nonSig?: [NonSigFn | null, NonSigFn | null] };
export type NonSigFn = (ss: number, ctrlSec: number, heldSec: number, t: number, td: number) => number;
export type JointEnd = { winner: 0 | 1; method: 'KO/TKO' | 'SUB' | 'DEC'; round: number; p: number };
type SimSide = { won: boolean; r1: number; ss: number; nonSig: number; td: number; kd: number; sub: number; ctrl: number; fb: number };
type SimFight = { t: number; dec: boolean; winner: 0 | 1; method: string; round: number; st: SimSide[] };
function drawEnding(opts: JointOpts, rnd: () => number): { pt: { t: number; dec: boolean }; winner: 0 | 1; method: string; round: number } {
  const ends = opts.ends!;
  const tot = ends.reduce((a, e) => a + Math.max(0, e.p), 0);
  let u = rnd() * tot, k = 0;
  while (k < ends.length - 1 && u > Math.max(0, ends[k].p)) { u -= Math.max(0, ends[k].p); k++; }
  const e = ends[k], rounds = Math.max(1, Math.round(opts.d.maxMin / 5));
  if (e.method === 'DEC') return { pt: { t: opts.d.maxMin, dec: true }, winner: e.winner, method: 'U-DEC', round: rounds };
  const pts = opts.d.pts.filter(x => !x.dec && Math.min(rounds, Math.max(1, Math.ceil(x.t / 5))) === e.round);
  const pm = pts.reduce((a, x) => a + x.p, 0);
  let t = (e.round - 1) * 5 + 2.5;
  if (pm > 0) { let v = rnd() * pm, j = 0; while (j < pts.length - 1 && v > pts[j].p) { v -= pts[j].p; j++; } t = pts[j].t; }
  return { pt: { t, dec: false }, winner: e.winner, method: e.method, round: e.round };
}
/** One simulated fight of the joint model (shared by the same-fight check and
 *  the 670 scenario dial, so both read the same fights). */
function drawJointFight(opts: JointOpts, rnd: () => number, cum: number[], c: number): SimFight {
  let pt: { t: number; dec: boolean }, winner: 0 | 1, method: string, round: number;
  if (opts.ends && opts.ends.length) ({ pt, winner, method, round } = drawEnding(opts, rnd));
  else {
    const u = rnd() * c; let j = 0; while (j < cum.length - 1 && cum[j] < u) j++;
    pt = opts.d.pts[j];
    winner = rnd() < opts.pWinA ? 0 : 1;
    method = pt.dec ? 'U-DEC' : (rnd() < opts.koShare[winner] ? 'KO/TKO' : 'SUB');
    round = pt.dec ? Math.round(opts.d.maxMin / 5) : Math.max(1, Math.ceil(pt.t / 5));
  }
  const t = pt.t;
  const z0 = gauss(rnd);
  const st = [0, 1].map(w => {
    const r = opts.r[w];
    const cv = r.ss.cv;
    const g = Math.exp(cv * (0.6 * z0 + 0.8 * gauss(rnd)) - (cv * cv) / 2);
    const won = winner === w;
    // 528 — pace follows the result (see simulateFP).
    const wi = won ? 0 : 1, hw = opts.hw?.[w];
    const fS = hw != null ? winLossPace(WIN_PACE.ss, hw)[wi] : 1, fT = hw != null ? winLossPace(WIN_PACE.td, hw)[wi] : 1, fC = hw != null ? winLossPace(WIN_PACE.ctrl, hw)[wi] : 1;
    // 694: a finishing win comes off a burst in the round he finishes in (the
    // fantasy predictor's FPX_FIN_BOOST), a KO winner rarely shoots, and a sub
    // winner strikes less. Off unless `fin` is passed (Scenario dial only).
    const fx = won && !pt.dec && opts.fin ? opts.fin : null;
    const fb = fx ? (fx.boost ?? 1) * (method === 'SUB' ? fx.subSs ?? 1 : 1) : 1;
    const before = (round - 1) * 5;
    const r1 = poissonDraw(r.ssR1.perMin * Math.min(5, t) * g * fS * (round === 1 ? fb : 1), rnd);
    const late = t > 5 ? (before - 5 + (t - before) * fb) / (t - 5) : 1;
    const ss = r1 + poissonDraw(r.ss.perMin * Math.max(0, t - 5) * g * fS * late, rnd);
    const nonSig = poissonDraw(r.nonSigPerMin * t * g * fS, rnd);
    const td = poissonDraw(r.td.perMin * t * g * fT * (fx && method === 'KO/TKO' ? fx.koTd ?? 1 : 1), rnd);
    const kd = poissonDraw(r.kd.perMin * t * g, rnd) + (won && method === 'KO/TKO' && rnd() < 0.5 ? 1 : 0);
    const sub = poissonDraw(r.subPerMin * t * g, rnd);
    const ctrl = Math.max(0, r.ctrlSecPerMin * t * g * fC);
    return { won, r1, ss, nonSig, td, kd, sub, ctrl, fb };
  });
  // 866: non-sig strikes from both sides' control once both are drawn.
  if (opts.nonSig) for (const w of [0, 1] as const) {
    const fn = opts.nonSig[w];
    if (fn) { const m = st[w]; m.nonSig = poissonDraw(Math.max(0, fn(m.ss, m.ctrl, Math.max(0, Math.min(t * 60 - m.ctrl, st[1 - w].ctrl)), t, m.td)), rnd); }
  }
  return { t, dec: pt.dec, winner, method, round, st };
}
function jointResValue(r: JointRes, who: 0 | 1, f: SimFight): number {
  const won = f.winner === who, inR = (!r.rounds || r.rounds.includes(f.dec ? 0 : f.round)) && (r.tMax == null || f.t < r.tMax) && (r.tMin == null || f.t > r.tMin);
  const o = f.st[1 - who], m = f.st[who];
  const v = r.kind === 'win' ? won && inR
    : r.kind === 'itd' ? won && !f.dec && inR
    : r.kind === 'dec' ? won && f.dec
    : r.kind === 'ko' ? won && !f.dec && f.method === 'KO/TKO' && inR
    : r.kind === 'sub' ? won && !f.dec && f.method === 'SUB' && inR
    : r.kind === 'g60' ? won && !f.dec && f.t <= 1
    : r.kind === 'fg60' ? !f.dec && f.t <= 1
    : r.kind === 'fend' ? !f.dec && inR && (!r.how || f.method === (r.how === 'ko' ? 'KO/TKO' : 'SUB'))
    : r.kind === 'gtd' ? f.dec
    : r.kind === 'most_ss' ? m.ss > o.ss
    : m.td > o.td;
  return v ? 1 : 0;
}
function jointLegValue(l: JointLeg, f: SimFight): number {
  if (l.stat === 'res') return l.res ? jointResValue(l.res, l.who, f) : 0;
  const s = f.st[l.who];
  return l.stat === 'fp' ? calcFPForPlatform(l.platform ?? 'pick6', s.ss, s.ss + s.nonSig, s.ctrl, f.t * 60, s.kd, s.td, 0, s.sub, s.won, f.method, f.round)
    : l.stat === 'ss' ? s.ss : l.stat === 'ss_r1' ? s.r1 : l.stat === 'td' ? s.td : l.stat === 'kd' ? s.kd
    : l.stat === 'ctrl' ? s.ctrl / 60 : l.stat === 'ft' ? f.t
    : l.stat === 'ko' ? (s.won && f.method === 'KO/TKO' ? 1 : 0) : (s.won && f.method === 'SUB' ? 1 : 0);
}
export function simulateFightJoint(opts: JointOpts & { legs: JointLeg[]; seed: number; n?: number }): { joint: number; marg: number[] } {
  const n = opts.n ?? 6000;
  const rnd = mulberry32(opts.seed);
  const cum: number[] = []; let c = 0;
  for (const x of opts.d.pts) { c += x.p; cum.push(c); }
  const hits = new Array<number>(opts.legs.length).fill(0);
  let joint = 0;
  for (let i = 0; i < n; i++) {
    const f = drawJointFight(opts, rnd, cum, c);
    let all = true;
    opts.legs.forEach((l, k) => {
      const v = jointLegValue(l, f);
      const hit = l.dir === 'over' ? v > l.line : v < l.line;
      if (hit) hits[k]++; else all = false;
    });
    if (all) joint++;
  }
  return { joint: joint / n, marg: hits.map(h => h / n) };
}

// ── 670 · SCENARIO DIAL ─────────────────────────────────────────────────────
// The same joint fights, sorted by how they end. For each script (fighter A or B
// by KO/TKO, SUB or decision; goes the distance; finished in round 1) it keeps
// how often the script happens, each leg's chance of going OVER inside it, and
// the fight's story: when it ends and what each fighter lands. Display only.
export type ScenarioKey = 'all' | 'dist' | 'r1' | 'a-ko' | 'a-sub' | 'a-dec' | 'b-ko' | 'b-sub' | 'b-dec';
export const SCENARIO_KEYS: ScenarioKey[] = ['all', 'dist', 'r1', 'a-ko', 'a-sub', 'a-dec', 'b-ko', 'b-sub', 'b-dec'];
export type ScenarioSide = { ss: number; ssR1: number; td: number; kd: number; ctrlMin: number;
  /** 700: SS and TD in each round (index 0 = R1), averaged over the script's fights; a round not reached counts 0. */
  ssByR: number[]; tdByR: number[] };
export type ScenarioOut = {
  key: ScenarioKey; p: number; n: number;
  /** P(over) per leg, in leg order (NaN when the script never happened). */
  pOver: number[];
  /** Median of each leg's value inside the script (FP per its book). */
  median: number[];
  /** 699: per group of legs (opts.groups), the share of the script's fights where
   *  every leg in it lands on its own side (over above the line, under below). */
  groupHit: number[];
  /** 700: per leg, each of the script's fights in draw order: 1 over, 0 under, 2 on the line (pairs read joint chances from it). */
  over: Uint8Array[];
  minutes: number; endRound: number[]; side: [ScenarioSide, ScenarioSide];
};
export function simulateScenarios(opts: JointOpts & { legs: JointLeg[]; seed: number; n?: number; groups?: number[][] }): ScenarioOut[] {
  const n = opts.n ?? 12000;
  const rnd = mulberry32(opts.seed);
  const cum: number[] = []; let c = 0;
  for (const x of opts.d.pts) { c += x.p; cum.push(c); }
  const rounds = Math.max(1, Math.round(opts.d.maxMin / 5));
  const groups = opts.groups ?? [];
  type Acc = { n: number; hits: number[]; gh: number[]; vals: number[][]; mins: number; endR: number[]; side: ScenarioSide[]; over: number[][] };
  const mk = (): Acc => ({ n: 0, hits: opts.legs.map(() => 0), gh: groups.map(() => 0), vals: opts.legs.map(() => []), mins: 0, endR: new Array<number>(rounds + 1).fill(0), side: [0, 1].map(() => ({ ss: 0, ssR1: 0, td: 0, kd: 0, ctrlMin: 0, ssByR: new Array<number>(rounds).fill(0), tdByR: new Array<number>(rounds).fill(0) })), over: opts.legs.map(() => [] as number[]) });
  const acc = new Map<ScenarioKey, Acc>(SCENARIO_KEYS.map(k => [k, mk()]));
  for (let i = 0; i < n; i++) {
    const f = drawJointFight(opts, rnd, cum, c);
    const who = f.winner === 0 ? 'a' : 'b';
    const how = f.dec ? 'dec' : f.method === 'KO/TKO' ? 'ko' : 'sub';
    const keys: ScenarioKey[] = ['all', `${who}-${how}` as ScenarioKey];
    if (f.dec) keys.push('dist');
    else if (f.t <= 5) keys.push('r1');
    const v = opts.legs.map(l => jointLegValue(l, f));
    const gOk = groups.map(g => g.every(j => (opts.legs[j].dir === 'over' ? v[j] > opts.legs[j].line : v[j] < opts.legs[j].line)));
    for (const k of keys) {
      const a = acc.get(k)!;
      gOk.forEach((ok, gi) => { if (ok) a.gh[gi]++; });
      a.n++; a.mins += f.t; a.endR[f.dec ? 0 : Math.min(rounds, f.round)]++;
      opts.legs.forEach((l, j) => { const ov = v[j] > l.line; if (ov) a.hits[j]++; a.vals[j].push(v[j]); a.over[j].push(ov ? 1 : v[j] < l.line ? 0 : 2); });
      f.st.forEach((s, w) => {
        const o = a.side[w]; o.ss += s.ss; o.ssR1 += s.r1; o.td += s.td; o.kd += s.kd; o.ctrlMin += s.ctrl / 60;
        // 700: R1 keeps its own count; the rest is shared over the later rounds by
        // minutes fought, the finishing round at the winner's burst. TD by minutes.
        const last = f.dec ? rounds : Math.min(rounds, f.round);
        const mins = Array.from({ length: last }, (_, k) => Math.max(0, Math.min(5, f.t - k * 5)));
        const wts = mins.map((m, k) => (k === 0 ? 0 : m * (k === last - 1 ? s.fb : 1)));
        const wSum = wts.reduce((x, y) => x + y, 0), mSum = mins.reduce((x, y) => x + y, 0);
        o.ssByR[0] += s.r1;
        if (wSum > 0) for (let k = 1; k < last; k++) o.ssByR[k] += (s.ss - s.r1) * wts[k] / wSum;
        if (mSum > 0) for (let k = 0; k < last; k++) o.tdByR[k] += s.td * mins[k] / mSum;
      });
    }
  }
  return SCENARIO_KEYS.map(key => {
    const a = acc.get(key)!;
    const d = Math.max(1, a.n);
    const med = (xs: number[]): number => { if (!xs.length) return NaN; const s = xs.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    return {
      key, p: a.n / n, n: a.n,
      pOver: a.hits.map(h => (a.n ? h / a.n : NaN)),
      groupHit: a.gh.map(h => (a.n ? h / a.n : NaN)),
      median: a.vals.map(med),
      minutes: a.mins / d,
      endRound: a.endR.map(x => x / d),
      side: a.side.map(o => ({ ss: o.ss / d, ssR1: o.ssR1 / d, td: o.td / d, kd: o.kd / d, ctrlMin: o.ctrlMin / d, ssByR: o.ssByR.map(x => x / d), tdByR: o.tdByR.map(x => x / d) })) as [ScenarioSide, ScenarioSide],
      over: a.over.map(xs => Uint8Array.from(xs)),
    };
  });
}
