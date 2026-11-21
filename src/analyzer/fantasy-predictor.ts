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
import { expectedMinutes, normCdf, poissonAtLeast, winLossPace, WIN_PACE, type FighterRates, type LenDist } from './prob-engine.js';

/** A posted line and, when the book shows both prices, its de-vigged P(over). */
export type FpxLine = { line: number; book: string; pOver?: number | null };
export type FpxLines = { ss: FpxLine | null; td: FpxLine | null; ctrl: FpxLine | null };
/** Per-minute paces this fight's prop lines imply (ctrl in seconds). `src`
 *  says, per stat, whether the pace came from a line or the engine. */
export type FpxPace = { ss: number; nonSig: number; td: number; ctrlSec: number; kd: number; sub: number; src: { ss: string; td: string; ctrl: string } };
export type FpxStats = { ss: number; nonSig: number; td: number; ctrlSec: number; kd: number; sub: number; rev?: number; ctrlMax?: number };
export type FpxScenario = { key: string; won: boolean; method: 'KO/TKO' | 'SUB' | 'DEC'; round: number; t: number; p: number; stats: FpxStats; fp: { ud: number; pp: number } };
export type FpxSummary = { win: number; loss: number; all: number; ceiling: number; floorWin: number };
export type FpxResult = {
  pace: FpxPace; expMin: number; rounds: number; pWin: number; koShare: number; oppKoShare: number;
  scenarios: FpxScenario[]; ud: FpxSummary; pp: FpxSummary; pQuickR1: number;
  /** True when who wins and how came from DK's Method of Victory. */
  mov: boolean;
  /** 624 — true when every ending's chance came from DK's Round and Method betting. */
  rmov: boolean;
  /** Median of the simulated fights at the line paces, per posted FP book. */
  sims: Array<FpxSim>;
};
/** GLOW-UP 621 — one posted FP line across the simulated fights: the whole
 *  spread, and the spread inside the wins, the losses and each ending, so a win
 *  can still go under (a slow decision) and a loss can still go over (a busy
 *  striker on PrizePicks). */
export type FpxSim = {
  platform: HistoricalScoringPlatform; line: number; median: number; p10: number; p90: number; pOver: number;
  pOverWin: number; pOverLoss: number;
  ends: Record<string, { pOver: number; p10: number; p90: number; mid: number; n: number; hist?: { rate: number; over: number; fights: number; model: number; mid: number; mean: number } }>;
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
export function linePace(d: LenDist, r: FighterRates, lines: FpxLines, tune: FpxTune = {}): FpxPace {
  const E = Math.max(1, expectedMinutes(d));
  // 622: a line's pace blended (geometric) with his own matchup pace (his
  // history against what this opponent has given up), weight `w` on the history.
  const W = tune.histW ?? FPX_HIST_W;
  const mix = (fromLine: number, own: number, w: number): number => (w > 0 && own > 0 && fromLine > 0 ? Math.exp((1 - w) * Math.log(fromLine) + w * Math.log(own)) : fromLine);
  const ctrlOwn = tune.ctrlMatch ?? r.ctrlSecPerMin;
  const ss = lines.ss ? mix(impliedTotal('ss', lines.ss) / E, r.ss.perMin, W.ss) : r.ss.perMin;
  const k = r.ss.perMin > 0 ? ss / r.ss.perMin : 1;
  const td = lines.td ? mix(impliedTotal('td', lines.td) / E, r.td.perMin, W.td) : r.td.perMin;
  const ctrlSec = lines.ctrl ? mix((impliedTotal('ctrl', lines.ctrl) * 60) / E, ctrlOwn, W.ctrl) : ctrlOwn;
  const ctrlTag = W.ctrl >= 1 ? `matchup ${(ctrlOwn / 60 * 5).toFixed(1)} min/round${lines.ctrl ? ` (line ${lines.ctrl.line})` : ''}` : null;
  const tag = (l: FpxLine | null): string => (l ? `${l.book} ${l.line}${l.pOver != null ? ` (${Math.round(l.pOver * 100)}% over)` : ''}` : 'engine pace');
  return { ss, nonSig: r.nonSigPerMin * Math.max(0.5, Math.min(2, k)), td, ctrlSec, kd: r.kd.perMin, sub: r.subPerMin, src: { ss: tag(lines.ss), td: tag(lines.td), ctrl: ctrlTag ?? tag(lines.ctrl) } };
}

/** Tunables, kept as inputs so the backtest can try them (dev). `winPace`:
 *  win/loss output ratios; `fin`: each side's share of wins that end early
 *  (his, then his opponent's), which decides who the finishes belong to;
 *  `revPerMin`: his reversal pace. */
export type FpxTune = { ns?: FpxNs | null; nsp?: FpxNsp | null; oppCtrlPace?: number; winPace?: { ss: number; td: number; ctrl: number }; fin?: [number, number] | null; revPerMin?: number; cvMul?: number; finBoost?: number; histW?: { ss: number; td: number; ctrl: number }; ctrlMatch?: number; ctrlCapSec?: number | null; ctrlCapShare?: number | null; burstLast?: boolean; decHist?: FpxEndHist | null; decHistK?: number; decHistTd?: boolean; decHistCtrl?: boolean; decHistLoss?: boolean; decLine?: { own: HistFight[] | null | undefined; opp: HistFight[] | null | undefined; now?: number } | null; decLineK?: number; decMidK?: number };

/** Expected stats for one ending at fight minute `t`. A KO/TKO win carries a
 *  knockdown half the time and the finishing submission is an attempt, the
 *  same rules the engine's FP simulation plays. */
export function scenarioStats(pace: FpxPace, t: number, won: boolean, method: 'KO/TKO' | 'SUB' | 'DEC', pWin: number, tune: FpxTune = {}, round?: number): FpxStats {
  const wi = won ? 0 : 1, wp = tune.winPace ?? WIN_PACE;
  const fS = winLossPace(wp.ss, pWin)[wi], fT = winLossPace(wp.td, pWin)[wi], fC = winLossPace(wp.ctrl, pWin)[wi];
  // 621: a finishing win comes off a burst, so its stats run above the line pace.
  // 624: only the round he finishes in runs hot; the rounds before it run at his
  // normal pace (an R3 KO no longer outscores a full decision).
  const boost = won && method !== 'DEC' ? (tune.finBoost ?? FPX_FIN_BOOST) : 1;
  const before = boost !== 1 && (tune.burstLast ?? FPX_BURST_LAST) ? Math.min(t, (Math.max(1, round ?? Math.ceil(t / 5)) - 1) * 5) : 0;
  const fb = t > 0 ? (before + (t - before) * boost) / t : boost;
  // 623b/624: control can't pass the most this matchup has shown, in total or
  // as a share of the minutes fought.
  const cap = Math.min(tune.ctrlCapSec ?? Infinity, tune.ctrlCapShare != null ? tune.ctrlCapShare * t * 60 : Infinity);
  // 625: a decision win is pulled toward how his own decision wins went and what
  // this opponent gave up in his decision losses (recent fights count more),
  // shrunk by how many there are. The loss side is off: it read worse in testing.
  const h = method === 'DEC' && tune.decHist ? (won ? tune.decHist.win : (tune.decHistLoss ?? FPX_DEC_HIST_LOSS) ? tune.decHist.loss : null) : null;
  const K = tune.decHistK ?? FPX_DEC_HIST_K;
  const pull = (model: number, rate: number): number => (h && h.n > 0 ? (model * K + rate * t * h.n) / (K + h.n) : model);
  const ss = pull(pace.ss * t * fS * fb, h?.ss ?? 0);
  const ssK = pace.ss * t * fS * fb > 0 ? ss / (pace.ss * t * fS * fb) : 1;
  const ctrlSec = Math.min((tune.decHistCtrl ?? FPX_DEC_HIST_CTRL) ? pull(pace.ctrlSec * t * fC * fb, (h?.ctrl ?? 0)) : pace.ctrlSec * t * fC * fb, cap);
  const td = (tune.decHistTd ?? FPX_DEC_HIST_TD) ? pull(pace.td * t * fT * fb, h?.td ?? 0) : pace.td * t * fT * fb;
  return {
    ss,
    // 666: his non-significant strikes (each 0.2 on UD / Pick6 / Betr) from his own
    // fights: so many per SS plus so many per minute of control, where ground and
    // pound and clinch work pile them up (nonSigFit). Without his history, the
    // old per-minute pace at the SS line's scale.
    // 866: with both fighters' records, from the league model (his SS, his
    // control, the minutes HE spends controlled, fight length, takedowns) times
    // how far his own record runs above it and how much this opponent gives up
    // (nonSigProfile). Being held down or on the fence still lets him pile up
    // short shots; 666's fit only counted his own control.
    nonSig: tune.nsp ? nonSigExpected(tune.nsp, ss, ctrlSec, heldCtrlSec(tune.oppCtrlPace ?? 0, t, pWin, won, ctrlSec, wp.ctrl), t, td)
      : tune.ns ? ss * tune.ns.a + (ctrlSec / 60) * tune.ns.b : pace.nonSig * t * fS * fb * ssK,
    td,
    ctrlSec,
    kd: pace.kd * t + (won && method === 'KO/TKO' ? 0.5 : 0),
    sub: pace.sub * t + (won && method === 'SUB' ? 1 : 0),
    rev: (tune.revPerMin ?? 0) * t,
    ctrlMax: Number.isFinite(cap) ? cap : undefined,
  };
}

// ── GLOW-UP 666 · his non-significant strikes ─────────────────────────────
// Underdog, Pick6 and Betr pay 0.2 for every strike landed and 0.2 more when it's
// significant, so the strikes that AREN'T significant count too. Most of them come
// from control (ground and pound, clinch work), so they're fitted per fighter as
// so many per SS (a) plus so many per minute of control (b), least squares over
// his UFC fights (UFCStats' Total minus Sig.), shrunk toward his plain
// non-sig-per-SS ratio (b = 0) by FPX_NS_K fights, so a thin record leans on the
// ratio. Null with fewer than two usable fights.
export type FpxNs = { a: number; b: number; n: number };
export const FPX_NS_K = 6;
export function nonSigFit(hist: Array<{ sigStr?: number | null; totStr?: number | null; ctrlSecs?: number | null }> | null | undefined, k = FPX_NS_K): FpxNs | null {
  const rows = (hist || [])
    .map(h => ({ ss: Number(h.sigStr), tot: Number(h.totStr), c: Number(h.ctrlSecs) / 60 }))
    .filter(r => Number.isFinite(r.ss) && Number.isFinite(r.tot) && Number.isFinite(r.c) && r.ss >= 0 && r.tot >= r.ss && r.c >= 0);
  if (rows.length < 2) return null;
  let sSs = 0, sCc = 0, sSc = 0, sYs = 0, sYc = 0, sY = 0, sS = 0;
  for (const r of rows) {
    const y = r.tot - r.ss;
    sSs += r.ss * r.ss; sCc += r.c * r.c; sSc += r.ss * r.c; sYs += y * r.ss; sYc += y * r.c; sY += y; sS += r.ss;
  }
  if (!(sS > 0)) return null;
  const ratio = sY / sS;
  let a = ratio, b = 0;
  const det = sSs * sCc - sSc * sSc;
  if (det > 1e-9 && sCc > 1e-9) {
    a = (sYs * sCc - sYc * sSc) / det;
    b = (sYc * sSs - sYs * sSc) / det;
    if (a < 0) { a = 0; b = sYc / sCc; }
    if (b < 0) { b = 0; a = sYs / sSs; }
  }
  const w = rows.length / (rows.length + k);
  const cl = (v: number, hi: number): number => Math.max(0, Math.min(hi, v));
  return { a: cl(w * a + (1 - w) * ratio, 3), b: cl(w * b, 8), n: rows.length };
}

// ── 866 · non-sig strikes from both records ──────────────────────────────
// League model of a fighter's non-significant strikes, least squares over 17,598
// UFC fighter-fights (UFCStats' Total minus Sig.): per SS, per minute of his
// control, per minute HIS OPPONENT controls him (strikes from the bottom and off
// the fence), per minute fought and per takedown. Then two shrunk factors: his
// own non-sig vs what the model expected in his past fights (NS_K expected
// strikes of prior), and what this opponent's past opponents landed on him vs
// the model. Walk-forward on 9,688 fights since 2016, given each fight's SS and
// control: miss 13.5 -> 8.2-8.6 per fight (both halves); from pre-fight paces
// alone 13.2/13.6 -> 12.0/12.5.
export const NS_LEAGUE = { ss: 0.114, ctrl: 6.52, held: 2.79, min: -0.479, td: -1.32 };
export const NS_K = 30;
export const FPX_NS_MUL = 1.05;
export type FpxNsp = { own: number; opp: number; n: number; on: number };
type NsHist = { sigStr?: number | null; totStr?: number | null; ctrlSecs?: number | null; timeSecs?: number | null; td?: number | null; oppStats?: { sigStr?: number | null; totStr?: number | null; ctrlSecs?: number | null } | null };
export function nsLeague(ss: number, ctrlMin: number, heldMin: number, t: number, td: number): number {
  return Math.max(0, NS_LEAGUE.ss * ss + NS_LEAGUE.ctrl * ctrlMin + NS_LEAGUE.held * heldMin + NS_LEAGUE.min * t + NS_LEAGUE.td * td);
}
/** His non-sig factor and the opponent's give-up factor (1 = league). Null
 *  when neither record has a usable fight. */
export function nonSigProfile(own: NsHist[] | null | undefined, opp: NsHist[] | null | undefined, k = NS_K): FpxNsp | null {
  const num = (v: unknown): number | null => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  let fy = 0, fe = 0, n = 0, oy = 0, oe = 0, on = 0;
  for (const h of own || []) {
    const ss = num(h.sigStr), tot = num(h.totStr), c = num(h.ctrlSecs), oc = num(h.oppStats?.ctrlSecs), t = num(h.timeSecs);
    if (ss == null || tot == null || c == null || oc == null || t == null || tot < ss || t <= 0) continue;
    fy += tot - ss; fe += nsLeague(ss, c / 60, oc / 60, t / 60, num(h.td) ?? 0); n++;
  }
  for (const h of opp || []) {
    const ss = num(h.oppStats?.sigStr), tot = num(h.oppStats?.totStr), c = num(h.oppStats?.ctrlSecs), oc = num(h.ctrlSecs), t = num(h.timeSecs);
    if (ss == null || tot == null || c == null || oc == null || t == null || tot < ss || t <= 0) continue;
    oy += tot - ss; oe += nsLeague(ss, c / 60, oc / 60, t / 60, 0); on++;
  }
  if (!n && !on) return null;
  return { own: (fy + k) / (fe + k), opp: (oy + k) / (oe + k), n, on };
}
/** Expected non-sig strikes for this SS, his control, the control he's under,
 *  the minutes and his takedowns. */
export function nonSigExpected(p: FpxNsp, ss: number, ctrlSec: number, heldSec: number, t: number, td: number): number {
  return FPX_NS_MUL * nsLeague(ss, ctrlSec / 60, heldSec / 60, t, td) * p.own * p.opp;
}
/** The control seconds his opponent should have on him in this ending: the
 *  opponent's matchup control pace over the minutes, more when the opponent
 *  wins, never more than the minutes he isn't controlling himself. */
export function heldCtrlSec(oppPace: number, t: number, pWin: number, won: boolean, ownCtrlSec: number, ctrlWinPace = WIN_PACE.ctrl): number {
  return Math.max(0, Math.min(t * 60 - ownCtrlSec, oppPace * t * winLossPace(ctrlWinPace, 1 - pWin)[won ? 1 : 0]));
}
/** His control per minute over his record (seconds). */
export function ctrlPerMin(hist: Array<{ ctrlSecs?: number | null; timeSecs?: number | null }> | null | undefined): number {
  const m = (hist || []).reduce((a, f) => a + (Number(f.timeSecs) || 0) / 60, 0);
  return m > 0 ? (hist || []).reduce((a, f) => a + (Number(f.ctrlSecs) || 0), 0) / m : 0;
}

/** Fantasy points for one ending, UD/Pick6/Betr scoring and PrizePicks'. The
 *  60-second R1 finish bonus is left out here (see pQuickR1). */
export function scenarioFp(s: FpxStats, won: boolean, method: string, round: number, t: number): { ud: number; pp: number } {
  const secs = Math.max(61, t * 60);
  const one = (pl: HistoricalScoringPlatform): number => calcFPForPlatform(pl, s.ss, s.ss + s.nonSig, s.ctrlSec, secs, s.kd, s.td, s.rev ?? 0, s.sub, won, method, round);
  return { ud: one('underdog'), pp: one('prizepicks') };
}

/** 623 — DK's Method of Victory, de-vigged: his KO / SUB / decision wins and
 *  his opponent's (= his losses). The sharpest read of who finishes how. */
export type FpxMov = { winKo: number; winSub: number; winDec: number; lossKo: number; lossSub: number; lossDec: number };
/** 624 — DK's Round and Method betting, de-vigged with the decision: his KO and
 *  SUB wins per round, his opponent's (= his losses), and the decision split
 *  between them. Every ending's chance straight from the market. */
export type FpxRoundMov = { winKo: number[]; winSub: number[]; lossKo: number[]; lossSub: number[]; winDec: number; lossDec: number };
export function predictFantasy(opts: { d: LenDist; r: FighterRates; lines: FpxLines; pWin: number; koShare: number; oppKoShare: number; fpLines: Array<{ platform: HistoricalScoringPlatform; line: number }>; seed: number; tune?: FpxTune; n?: number; mov?: FpxMov | null; rmov?: FpxRoundMov | null }): FpxResult {
  const { d, r } = opts;
  const rounds = Math.max(1, Math.round(d.maxMin / 5));
  const ok = (v: number): boolean => Number.isFinite(v) && v >= 0;
  const rm = opts.rmov && [opts.rmov.winKo, opts.rmov.winSub, opts.rmov.lossKo, opts.rmov.lossSub].every(a => a.length === rounds && a.every(ok)) && ok(opts.rmov.winDec) && ok(opts.rmov.lossDec) ? opts.rmov : null;
  const sumA = (a: number[]): number => a.reduce((x, y) => x + y, 0);
  // Round and Method prices fold down to the method split when both are there.
  const mov = rm ? { winKo: sumA(rm.winKo), winSub: sumA(rm.winSub), winDec: rm.winDec, lossKo: sumA(rm.lossKo), lossSub: sumA(rm.lossSub), lossDec: rm.lossDec }
    : opts.mov && Object.values(opts.mov).every(ok) ? opts.mov : null;
  // With DK's method prices, who wins and how come from them; otherwise his
  // record and the moneyline.
  const pWin = mov ? mov.winKo + mov.winSub + mov.winDec : opts.pWin;
  const koShare = mov && mov.winKo + mov.winSub > 0 ? mov.winKo / (mov.winKo + mov.winSub) : opts.koShare;
  const oppKoShare = mov && mov.lossKo + mov.lossSub > 0 ? mov.lossKo / (mov.lossKo + mov.lossSub) : opts.oppKoShare;
  const tune = opts.tune ?? {};
  const pace = linePace(d, r, opts.lines, tune);
  // Finish mass and its mean minute, per round; the decision at full length.
  const mass = new Array<number>(rounds).fill(0), tSum = new Array<number>(rounds).fill(0);
  const ptsOf: Array<Array<{ t: number; p: number }>> = Array.from({ length: rounds }, () => []);
  let pDec = 0, quick = 0;
  for (const x of d.pts) {
    if (x.dec) { pDec += x.p; continue; }
    const k = Math.min(rounds, Math.max(1, Math.ceil(x.t / 5))) - 1;
    mass[k] += x.p; tSum[k] += x.p * x.t; ptsOf[k].push({ t: x.t, p: x.p });
    if (x.t <= 1) quick += x.p;
  }
  const pQuickR1 = mass[0] > 0 ? Math.min(1, quick / mass[0]) : 0;
  // Who the finishes belong to. Without `fin` a finish is his in proportion to
  // his win chance; with it, a finisher owns more of the early endings and a
  // decision fighter's wins go long more often.
  let pFin = Math.max(0, 1 - pDec);
  let finW = pWin * pFin, finL = (1 - pWin) * pFin;
  if (mov) {
    // The finish / decision split per side straight from the method prices.
    finW = mov.winKo + mov.winSub; finL = mov.lossKo + mov.lossSub; pFin = finW + finL;
  } else if (tune.fin && pFin > 0) {
    const [a, b] = tune.fin;
    const c = pFin / Math.max(1e-6, pWin * a + (1 - pWin) * b);
    finW = Math.min(pWin, pWin * a * c); finL = Math.min(1 - pWin, (1 - pWin) * b * c);
    const sc = pFin / Math.max(1e-6, finW + finL); // re-pin the total finish mass after the caps
    finW = Math.min(pWin, finW * sc); finL = Math.min(1 - pWin, finL * sc);
  }
  const scenarios: FpxScenario[] = [];
  const add = (won: boolean, method: 'KO/TKO' | 'SUB' | 'DEC', round: number, t: number, p: number): void => {
    const stats = scenarioStats(pace, t, won, method, pWin, tune, round);
    scenarios.push({ key: `${won ? 'W' : 'L'}-${method}-${round}`, won, method, round, t, p, stats, fp: scenarioFp(stats, won, method, round, t) });
  };
  const massTot = mass.reduce((x, y) => x + y, 0);
  for (const won of [true, false]) {
    const fin = won ? finW : finL, dec = (won ? pWin : 1 - pWin) - fin;
    const ko = won ? koShare : oppKoShare;
    for (let k = 0; k < rounds; k++) {
      const t = mass[k] > 0 ? tSum[k] / mass[k] : k * 5 + 2.5;
      const share = massTot > 0 ? mass[k] / massTot : 0;
      add(won, 'KO/TKO', k + 1, t, rm ? (won ? rm.winKo : rm.lossKo)[k] : fin * share * ko);
      add(won, 'SUB', k + 1, t, rm ? (won ? rm.winSub : rm.lossSub)[k] : fin * share * (1 - ko));
    }
    add(won, 'DEC', rounds, d.maxMin, Math.max(0, rm ? (won ? rm.winDec : rm.lossDec) : dec));
  }
  const summary = (pl: 'ud' | 'pp'): FpxSummary => {
    const bonus = pl === 'ud' ? FANTASY_SCORING.quickWinBonus * pQuickR1 : 0;
    const val = (s: FpxScenario): number => s.fp[pl] + (s.won && s.method !== 'DEC' && s.round === 1 ? bonus : 0);
    const avg = (xs: FpxScenario[]): number => { const w = xs.reduce((a, s) => a + s.p, 0); return w > 0 ? xs.reduce((a, s) => a + s.p * val(s), 0) / w : 0; };
    const wins = scenarios.filter(s => s.won), losses = scenarios.filter(s => !s.won);
    return { win: avg(wins), loss: avg(losses), all: avg(scenarios), ceiling: Math.max(...wins.map(s => s.fp[pl])), floorWin: Math.min(...wins.map(s => s.fp[pl])) };
  };
  // The fair line: the middle of whole simulated fights. Each fight draws one
  // ending from the table (so who wins and how agree with it), a minute inside
  // that round, one pace factor shared by every stat, then counts.
  const sims = opts.fpLines.length ? simulateEndings(scenarios, ptsOf, r.ss.cv * (tune.cvMul ?? FPX_CV_MUL), opts.fpLines, opts.seed, opts.n ?? 4000) : [];
  // 626: a decision win's % over also leans on how often this fight's decision
  // wins cleared this very line (his decision wins and what this opponent gave
  // up in his decision losses, at the line's scoring, newer fights counting
  // more), with FPX_DEC_LINE_K fights of weight for the simulation.
  const wdec = scenarios.find(x => x.won && x.method === 'DEC');
  const pTot = scenarios.reduce((a, x) => a + x.p, 0), pWinTot = scenarios.filter(x => x.won).reduce((a, x) => a + x.p, 0);
  if (tune.decLine && wdec && wdec.p > 0 && pTot > 0 && pWinTot > 0) for (const sm of sims) {
    const e = sm.ends[wdec.key], hr = sm.line > 0 && e?.n ? decisionWinOverRate(tune.decLine.own, tune.decLine.opp, sm.platform, sm.line, tune.decLine.now, d.maxMin) : null;
    if (!e || !hr) continue;
    const K = tune.decLineK ?? FPX_DEC_LINE_K, p1 = (e.pOver * K + hr.rate * hr.n) / (K + hr.n), dp = p1 - e.pOver;
    sm.pOver += (wdec.p / pTot) * dp; sm.pOverWin += (wdec.p / pWinTot) * dp;
    // 626b: the ending's middle moves toward what these fights scored at this
    // book (FPX_DEC_MID_K fights of weight for the simulation), its spread with it.
    const KM = tune.decMidK ?? FPX_DEC_MID_K, sh = (e.mid * KM + hr.mean * hr.n) / (KM + hr.n) - e.mid;
    e.hist = { rate: hr.rate, over: hr.over, fights: hr.fights, model: p1 - dp, mid: e.mid, mean: hr.mean };
    e.pOver = p1; e.mid += sh; e.p10 += sh; e.p90 += sh;
  }
  return { pace, expMin: expectedMinutes(d), rounds, pWin, koShare, oppKoShare, scenarios, ud: summary('ud'), pp: summary('pp'), pQuickR1, sims, mov: !!mov, rmov: !!rm };
}

/** How much wider than his SS pace spread a fight's output runs (621 backtest). */
export const FPX_CV_MUL = 1;
/** 622: weight on his own matchup pace when a line exists (0 = line only). */
export const FPX_HIST_W = { ss: 0, td: 0, ctrl: 1 };
/** 623b — the most control one fight can realistically hold: the larger of his
 *  own best control fight and the most this opponent has ever given up, times
 *  `mul`. Null without 3+ fights on both sides. */
export function ctrlCapSec(own: Array<{ ctrlSecs?: number | null }> | null | undefined, oppHist: Array<{ oppStats?: { ctrlSecs?: number | null } | null }> | null | undefined, mul = FPX_CTRL_CAP_MUL): number | null {
  if (!own || own.length < 3 || !oppHist || oppHist.length < 3) return null;
  const a = Math.max(...own.map(f => Number(f.ctrlSecs) || 0));
  const b = Math.max(...oppHist.map(f => Number(f.oppStats?.ctrlSecs) || 0));
  return Math.max(60, Math.max(a, b) * mul);
}
export const FPX_CTRL_CAP_MUL = 1;
/** 624 — the most control one fight can hold as a share of its minutes: the
 *  largest share in his fights or given up by this opponent, over fights of 5+
 *  minutes (3 such fights between them), else the league's 95th percentile. */
export function ctrlCapShare(own: Array<{ ctrlSecs?: number | null; timeSecs?: number | null }> | null | undefined, oppHist: Array<{ timeSecs?: number | null; oppStats?: { ctrlSecs?: number | null } | null }> | null | undefined, minSecs = FPX_CTRL_SHARE_MIN_SECS): number {
  const share = <T extends { timeSecs?: number | null }>(xs: T[] | null | undefined, c: (f: T) => number): number[] => (xs || []).filter(f => Number(f.timeSecs) >= minSecs).map(f => c(f) / Number(f.timeSecs));
  const xs = [...share(own, f => Number(f.ctrlSecs) || 0), ...share(oppHist, f => Number(f.oppStats?.ctrlSecs) || 0)];
  return xs.length < 3 ? FPX_CTRL_SHARE_LEAGUE : Math.min(0.9, Math.max(0.1, ...xs));
}
/** 95th percentile of control per minute fought across the cached roster (fights of 5+ min). */
export const FPX_CTRL_SHARE_LEAGUE = 0.67;
export const FPX_CTRL_SHARE_MIN_SECS = 300;
/** 625 — per-minute SS and TD in this fight's two decision endings from history:
 *  his decision wins with what the opponent gave up in his decision losses, and
 *  his decision losses with what the opponent's victims landed in his decision
 *  wins. Each fight weighs 0.5^(years ago / half-life); `n` is the weight sum. */
export type FpxEndHist = { win: { ss: number; td: number; ctrl: number; n: number; fights: number } | null; loss: { ss: number; td: number; ctrl: number; n: number; fights: number } | null };
type FpxHistStats = { sigStr?: number | null; totStr?: number | null; td?: number | null; ctrlSecs?: number | null; kd?: number | null; rev?: number | null; sub?: number | null };
type HistFight = FpxHistStats & { date?: string | null; result?: string | null; method?: string | null; timeSecs?: number | null; round?: number | null; oppStats?: FpxHistStats | null };
export function decisionHistory(own: HistFight[] | null | undefined, oppHist: HistFight[] | null | undefined, now = Date.now(), halfLifeYrs = FPX_DEC_HIST_HALF_LIFE): FpxEndHist {
  const age = (f: HistFight): number => { const t = Date.parse(String(f.date || '').replace(/\./g, '')); return Number.isFinite(t) ? Math.max(0, (now - t) / 31557600000) : 5; };
  const dec = (f: HistFight, r: string): boolean => f.result === r && /DEC/i.test(String(f.method || '')) && Number(f.timeSecs) > 0;
  const side = (mine: HistFight[], theirs: HistFight[]): FpxEndHist['win'] => {
    let w = 0, ss = 0, td = 0, ct = 0;
    const add = (f: HistFight, s: number, d: number, c: number): void => { const k = Math.pow(0.5, age(f) / halfLifeYrs), m = Number(f.timeSecs) / 60; w += k; ss += k * (s / m); td += k * (d / m); ct += k * (c / m); };
    for (const f of mine) add(f, Number(f.sigStr) || 0, Number(f.td) || 0, Number(f.ctrlSecs) || 0);
    for (const f of theirs) add(f, Number(f.oppStats?.sigStr) || 0, Number(f.oppStats?.td) || 0, Number(f.oppStats?.ctrlSecs) || 0);
    return w > 0 ? { ss: ss / w, td: td / w, ctrl: ct / w, n: w, fights: mine.length + theirs.length } : null;
  };
  const o = own || [], p = (oppHist || []).filter(f => f.oppStats);
  return { win: side(o.filter(f => dec(f, 'win')), p.filter(f => dec(f, 'loss'))), loss: side(o.filter(f => dec(f, 'loss')), p.filter(f => dec(f, 'win'))) };
}
export const FPX_DEC_HIST_HALF_LIFE = 2;
/** 625: fights of weight the line-based decision numbers carry against that history. */
export const FPX_DEC_HIST_K = 2;
/** 625: takedowns are pulled too (both halves of the backtest read better with them). */
export const FPX_DEC_HIST_TD = true;
/** 625: decision losses keep the line pace (pulling them raised the whole-line Brier). */
export const FPX_DEC_HIST_LOSS = false;
/** 625: control stays off: it cut decision-win CTRL misses (2.38 -> 2.20 min) but read worse on the early half. */
export const FPX_DEC_HIST_CTRL = false;
/** 626 — how often his wins are finishes, shrunk with one finish and one
 *  decision: with no DK method prices, a finisher owns more of the finishes and a
 *  decision fighter's wins go long more often (`tune.fin`). */
export function finishRate(hist: Array<{ result?: string | null; method?: string | null }> | null | undefined): number {
  const W = (hist || []).filter(f => f.result === 'win');
  return (W.filter(f => !/DEC/i.test(String(f.method || ''))).length + 1) / (W.length + 2);
}
/** 626 — fight length when DK's round markets are missing (the history fallback):
 *  the same finish times reweighted so the decision share is DK's distance price,
 *  else so `surv` of fights are still going at the pick'em fight-time line. */
export function fpxLenFallback(d: LenDist, opts: { pDec?: number | null; ftLine?: number | null; surv?: number }): { d: LenDist; how: 'distance' | 'ft-line' } | null {
  const pd0 = d.pts.filter(x => x.dec).reduce((a, x) => a + x.p, 0);
  if (!(pd0 > 0 && pd0 < 1)) return null;
  const rw = (pd: number): LenDist => ({ ...d, pts: d.pts.map(x => ({ ...x, p: x.dec ? (x.p * pd) / pd0 : (x.p * (1 - pd)) / (1 - pd0) })) });
  if (opts.pDec != null && opts.pDec > 0 && opts.pDec < 1) return { d: rw(opts.pDec), how: 'distance' };
  const L = opts.ftLine, S = opts.surv ?? FPX_FT_LINE_SURV;
  if (L == null || !(L > 0)) return null;
  if (L >= d.maxMin - 0.1) return { d: rw(S), how: 'ft-line' };
  const surv = (dd: LenDist): number => dd.pts.filter(x => x.t > L).reduce((a, x) => a + x.p, 0);
  let lo = 0.01, hi = 0.99;
  for (let k = 0; k < 30; k++) { const md = (lo + hi) / 2; if (surv(rw(md)) < S) lo = md; else hi = md; }
  return { d: rw((lo + hi) / 2), how: 'ft-line' };
}
/** 626: pick'em fight-time lines went over 42% of the time across the archive. */
export const FPX_FT_LINE_SURV = 0.42;
/** 626: fights of weight the simulated decision-win % over carries against the
 *  history's rate at the line (4 read best on past lines; 1 and 2 ran too far). */
export const FPX_DEC_LINE_K = 4;
/** 626b — fights of weight the simulated middle of a decision win keeps against
 *  what this fight's full-length decision wins scored at that book. On 124 past
 *  decision wins (4 seeds) the shown FP missed by 17.1 / 16.0 a fight (early /
 *  late half) at the row's stats, 14.5 / 13.2 at K 1, 15.0 / 13.1 at K 2. */
export const FPX_DEC_MID_K = 1;

/** 626 — how often this fight's decision wins cleared `line` under `platform`'s
 *  scoring: his decision wins, plus the winners' scores in this opponent's
 *  decision losses, each weighted 0.5^(years ago / half-life). Only decisions of
 *  this fight's full length count (a 3-round decision says little about 25 minutes). */
export function decisionWinOverRate(own: HistFight[] | null | undefined, oppHist: HistFight[] | null | undefined, platform: HistoricalScoringPlatform, line: number, now = Date.now(), fullMin = 15, halfLifeYrs = FPX_DEC_HIST_HALF_LIFE): { rate: number; n: number; over: number; fights: number; mean: number } | null {
  let w = 0, o = 0, over = 0, fights = 0, sum = 0;
  const add = (f: HistFight, st: FpxHistStats | null | undefined): void => {
    if (!st || Math.abs(Number(f.timeSecs) / 60 - fullMin) > 1 || !/DEC/i.test(String(f.method || ''))) return;
    const t = Date.parse(String(f.date || '').replace(/\./g, ''));
    const k = Math.pow(0.5, (Number.isFinite(t) ? Math.max(0, (now - t) / 31557600000) : 5) / halfLifeYrs);
    const fp = calcFPForPlatform(platform, st.sigStr, st.totStr, st.ctrlSecs, f.timeSecs, st.kd, st.td, st.rev, st.sub, true, f.method, f.round);
    const hit = fp > line ? 1 : 0;
    w += k; o += k * hit; sum += k * fp; over += hit; fights++;
  };
  for (const f of own || []) if (f.result === 'win') add(f, f);
  for (const f of oppHist || []) if (f.result === 'loss') add(f, f.oppStats);
  return w > 0 ? { rate: o / w, n: w, over, fights, mean: sum / w } : null;
}
/** 624: the finishing burst lands in the finishing round only. */
export const FPX_BURST_LAST = true;
/** Average control seconds per fight minute across the cached roster. */
export const FPX_LEAGUE_CTRL = 12;
/** 622 — his control pace against this opponent: his own control seconds per
 *  minute, scaled by how much control this opponent has given up per minute
 *  (shrunk with 15 minutes of league average), against the league average. */
export function ctrlMatchPace(ownPerMin: number, oppHist: Array<{ timeSecs?: number | null; oppStats?: { ctrlSecs?: number | null } | null }> | null | undefined): { pace: number; allowed: number | null } {
  if (!oppHist || !oppHist.length) return { pace: ownPerMin, allowed: null };
  const m = oppHist.reduce((a, f) => a + (Number(f.timeSecs) || 0) / 60, 0);
  const c = oppHist.reduce((a, f) => a + (Number(f.oppStats?.ctrlSecs) || 0), 0);
  const allowed = (c + FPX_LEAGUE_CTRL * 15) / (m + 15);
  return { pace: ownPerMin * (allowed / FPX_LEAGUE_CTRL), allowed };
}
/** Stat multiplier on finishing wins (621 backtest). */
export const FPX_FIN_BOOST = 1.6;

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
/** 624: the fewest simulated fights any ending gets. */
export const FPX_MIN_SIMS_PER_END = 200;
function simulateEndings(sc: FpxScenario[], ptsOf: Array<Array<{ t: number; p: number }>>, cv: number, lines: Array<{ platform: HistoricalScoringPlatform; line: number }>, seed: number, n: number): FpxResult['sims'] {
  const rnd = mulberry(seed);
  const tot = sc.reduce((a, s) => a + s.p, 0);
  // 624: each ending gets its share of the n fights but never fewer than 200,
  // weighted back by its chance afterwards, so a 1% ending's % over is steady
  // while the likeliest ones keep their full count.
  const vals = lines.map(() => sc.map(() => [] as number[]));
  sc.forEach((s, j) => {
    if (!(s.p > 0)) return;
    const pts = s.method === 'DEC' ? null : ptsOf[s.round - 1];
    const pm = pts ? pts.reduce((a, x) => a + x.p, 0) : 0;
    const m = Math.max(FPX_MIN_SIMS_PER_END, Math.ceil((n * s.p) / Math.max(1e-9, tot)));
    for (let i = 0; i < m; i++) {
      // A minute inside the ending's round, by the length markets' shape.
      let t = s.t;
      if (pts && pts.length) { let v = rnd() * pm, k = 0; while (k < pts.length - 1 && v > pts[k].p) { v -= pts[k].p; k++; } t = pts[k].t; }
      const k = s.t > 0 ? t / s.t : 1;
      const z = Math.sqrt(-2 * Math.log(Math.max(1e-12, rnd()))) * Math.cos(2 * Math.PI * rnd());
      const g = Math.exp(z * cv - (cv * cv) / 2) * k;
      const st = s.stats;
      const ss = poisson(st.ss * g, rnd), nonSig = poisson(st.nonSig * g, rnd), td = poisson(st.td * g, rnd), rev = poisson((st.rev ?? 0) * g, rnd);
      const kdBase = s.won && s.method === 'KO/TKO' ? 0.5 : 0, subBase = s.won && s.method === 'SUB' ? 1 : 0;
      const kd = poisson(Math.max(0, st.kd - kdBase) * g, rnd) + (kdBase && rnd() < 0.5 ? 1 : 0);
      const sub = poisson(Math.max(0, st.sub - subBase) * g, rnd) + subBase;
      const ctrl = Math.min(st.ctrlSec * g, st.ctrlMax != null ? st.ctrlMax * k : Infinity);
      lines.forEach((l, li) => vals[li][j].push(calcFPForPlatform(l.platform, ss, ss + nonSig, ctrl, t * 60, kd, td, rev, sub, s.won, s.method === 'DEC' ? 'U-DEC' : s.method, s.round)));
    }
  });
  return lines.map((l, li) => {
    const qOf = (ys: number[], f: number): number => ys[Math.min(ys.length - 1, Math.floor(f * ys.length))] ?? 0;
    const ws = sc.map(s => (tot > 0 ? s.p / tot : 0)), yss = sc.map((_, j) => vals[li][j].sort((a, b) => a - b));
    const all: Array<[number, number]> = [];
    yss.forEach((ys, j) => { for (const y of ys) all.push([y, ws[j] / ys.length]); });
    all.sort((a, b) => a[0] - b[0]);
    const wq = (f: number): number => { let c = 0; for (const [y, w] of all) { c += w; if (c >= f) return y; } return all.length ? all[all.length - 1][0] : 0; };
    const median = wq(0.5);
    const over = (ys: number[]): number => (ys.length ? ys.filter(v => v > l.line).length / ys.length : 0);
    const ends: FpxSim['ends'] = {};
    let pOver = 0, wWin = 0, oWin = 0, wLoss = 0, oLoss = 0;
    sc.forEach((s, j) => {
      const ys = yss[j], po = over(ys), w = ws[j];
      ends[s.key] = { pOver: po, p10: qOf(ys, 0.1), p90: qOf(ys, 0.9), mid: qOf(ys, 0.5), n: ys.length };
      if (!ys.length) return;
      pOver += w * po;
      if (s.won) { wWin += w; oWin += w * po; } else { wLoss += w; oLoss += w * po; }
    });
    return { platform: l.platform, line: l.line, pOver, median, p10: wq(0.1), p90: wq(0.9), pOverWin: wWin > 0 ? oWin / wWin : 0, pOverLoss: wLoss > 0 ? oLoss / wLoss : 0, ends };
  });
}

/** GLOW-UP 619c — what one ending needs to clear a posted FP line: the SS total
 *  at its other stats (non-sig strikes riding along at `nonSigRatio` on
 *  Underdog / Pick6 / Betr), or the extra takedowns at its SS (5 each on both
 *  scorings). `gap` > 0 means it already clears by that much. */
export function fpNeeds(s: FpxStats, fpNow: number, line: number, scoring: 'ud' | 'pp', nonSigRatio: number): { gap: number; ss: number; extraTd: number; reach: boolean } {
  const gap = fpNow - line;
  const perSs = scoring === 'pp' ? 0.5 : 0.4 + 0.2 * Math.max(0, nonSigRatio);
  const short = Math.max(0, -gap);
  const ss = s.ss + short / perSs, extraTd = Math.ceil(short / 5);
  // Out of reach: more than 2.5× the ending's own SS (and 15+ more) with no
  // realistic takedown route (5+ more).
  const reach = gap > 0 || ss <= Math.max(2.5 * s.ss, s.ss + 15) || extraTd <= 4;
  return { gap, ss, extraTd, reach };
}
