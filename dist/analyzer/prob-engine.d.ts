import type { FightResult, OppFightResult } from '../types/index.js';
import { type HistoricalScoringPlatform } from './fantasy-scoring.js';
/** One point of the fight-length distribution: the fight ends at minute `t`
 *  with probability `p`; `dec` marks the decision mass at the full length. */
export type LenPoint = {
    t: number;
    p: number;
    dec: boolean;
};
export type LenDist = {
    maxMin: number;
    pts: LenPoint[];
    source: 'dk-minute' | 'dk-ladder' | 'dk-markets' | 'history';
};
/** A per-minute rate with how far one fight's pace strays from it (cv) and how
 *  many fights it rests on. */
export type Rate = {
    perMin: number;
    cv: number;
    n: number;
};
export type FighterRates = {
    ss: Rate;
    ssR1: Rate;
    ssLate: Rate;
    td: Rate;
    kd: Rate;
    ctrlSecPerMin: number;
    nonSigPerMin: number;
    subPerMin: number;
};
export type League = {
    ss: number;
    ssR1: number;
    td: number;
    kd: number;
};
export declare const normCdf: (z: number) => number;
/** P(N ≥ k) for N ~ Poisson(λ). */
export declare function poissonAtLeast(lambda: number, k: number): number;
/** From DK's Time-of-Finish minute buckets (conditional on a finish) and P(decision). */
export declare function lenFromMinuteBuckets(shape: Array<{
    start: number;
    p: number;
}>, pDecision: number, maxRounds: number): LenDist;
/** From DK's round-start ladder: P(reach round r) for r = 1..maxRounds, finishes
 *  spread uniformly over each round (half-minute steps), decision at full length. */
export declare function lenFromLadder(reach: number[], pDecision: number, maxRounds: number): LenDist;
/** GLOW-UP 518 — every DK fight-length market at once. `anchors` are points on
 *  the survival curve: P(fight still going at t minutes) — start-round N at
 *  t = 5(N−1), Total Rounds over N.5 at t = 5·N.5 — plus P(decision) at full
 *  length. Made monotone, then the finish mass between neighbouring anchors is
 *  spread over that stretch: by DK's Time-of-Finish shape when it is posted,
 *  evenly otherwise. */
export declare function lenFromSurvival(anchors: Array<{
    t: number;
    s: number;
}>, pDecision: number, maxRounds: number, shape?: Array<{
    start: number;
    p: number;
}> | null): LenDist;
/** Fallback: both fighters' past fight lengths, pooled. A fight that ran its full
 *  scheduled length counts as a decision at this card's full length. */
export declare function lenFromHistory(minutes: number[], maxRounds: number): LenDist | null;
export declare const expectedMinutes: (d: LenDist) => number;
export declare const pDecisionOf: (d: LenDist) => number;
/** GLOW-UP 516 — tunables the Engine Backtest searches per stat.
 *  halfLife: fights until a result counts half (Infinity = whole record equal).
 *  oppExp: how much of the opponent's allowed-vs-league ratio is applied (0.5 = sqrt).
 *  shrinkK: league-pace fights mixed in (higher = more pull to the league). */
export type EngineTune = {
    halfLife: number;
    oppExp: number;
    shrinkK: number;
    r1Split?: number;
    standAdj?: number;
    oppMin?: number;
};
export declare const DEFAULT_TUNE: EngineTune;
/** GLOW-UP 520 — how much of THIS fight should be spent in control (either way)
 *  against how much of this fighter's past fights were. Both fighters' own
 *  control rates set this fight's expectation; his record (his control plus
 *  control against him) sets his baseline. More standing time = more striking
 *  minutes. Bounded 0.8–1.25. */
export declare function standingFactor(own: FightResult[], oppOwn: FightResult[] | null): number;
/** The fighter's own rates, adjusted by what this opponent allows: the
 *  opponent's allowed pace relative to the league, square-rooted (half the
 *  opponent's effect — both records are noisy). */
export declare function ratesFor(hist: FightResult[], oppAllowed: OppFightResult[] | null, league: League, tune?: EngineTune, oppOwn?: FightResult[] | null): FighterRates;
/** P(count > line) for a volume stat, mixed over the length distribution.
 *  Mean pace·t; variance = Poisson noise + (cv·mean)² pace uncertainty. */
export declare function probOverVolume(d: LenDist, r: Rate, line: number, r1?: boolean, sdMul?: number, late?: Rate): {
    pOver: number;
    mean: number;
};
/** P(count ≥ k) for TD / KD, Poisson mixed over the length distribution. */
export declare function probAtLeastCount(d: LenDist, r: Rate, k: number): {
    p: number;
    mean: number;
};
export declare function seedOf(s: string): number;
export type FpSim = {
    platform: HistoricalScoringPlatform;
    line: number;
    pOver: number;
    median: number;
    p10: number;
    p90: number;
};
/** GLOW-UP 528 — a fighter's pace in fights he wins against fights he loses
 *  (same fighter, UFCStats cache, 2026-10-02: 212 fighters with 2+ of each).
 *  Winners land ~1.45× the strikes and ~2× the takedowns and control. */
export declare const WIN_PACE: {
    ss: number;
    td: number;
    ctrl: number;
};
/** [win, loss] pace multipliers for ratio `R`, centred on his record: `hw` is
 *  his past win share, so his usual mix of wins and losses still averages ×1. */
export declare function winLossPace(R: number, hw: number): [number, number];
/** Simulate `n` fights: length from `d`; the fighter wins with `pWin`; a finish
 *  before the full length is the winner's KO or SUB (the fighter's own finish
 *  mix when he wins); stats accrue at a pace scaled by one shared per-fight
 *  factor (a fast fight is fast across stats). Each book's FP rules score it.
 *  528 — with `hw` (his past win share) the pace also follows the result: more
 *  strikes, takedowns and control in the wins, fewer in the losses. */
export declare function simulateFP(opts: {
    d: LenDist;
    r: FighterRates;
    pWin: number;
    koShare: number;
    lines: Array<{
        platform: HistoricalScoringPlatform;
        line: number;
    }>;
    seed: number;
    n?: number;
    hw?: number;
}): FpSim[];
export type JointLeg = {
    who: 0 | 1;
    stat: 'fp' | 'ss' | 'ss_r1' | 'td' | 'kd' | 'ctrl' | 'ft' | 'ko' | 'sub';
    dir: 'over' | 'under';
    line: number;
    platform?: HistoricalScoringPlatform;
};
type JointOpts = {
    d: LenDist;
    r: [FighterRates, FighterRates];
    pWinA: number;
    koShare: [number, number];
    hw?: [number, number];
};
export declare function simulateFightJoint(opts: JointOpts & {
    legs: JointLeg[];
    seed: number;
    n?: number;
}): {
    joint: number;
    marg: number[];
};
export type ScenarioKey = 'all' | 'dist' | 'r1' | 'a-ko' | 'a-sub' | 'a-dec' | 'b-ko' | 'b-sub' | 'b-dec';
export declare const SCENARIO_KEYS: ScenarioKey[];
export type ScenarioSide = {
    ss: number;
    ssR1: number;
    td: number;
    kd: number;
    ctrlMin: number;
};
export type ScenarioOut = {
    key: ScenarioKey;
    p: number;
    n: number;
    /** P(over) per leg, in leg order (NaN when the script never happened). */
    pOver: number[];
    /** Median of each leg's value inside the script (FP per its book). */
    median: number[];
    minutes: number;
    endRound: number[];
    side: [ScenarioSide, ScenarioSide];
};
export declare function simulateScenarios(opts: JointOpts & {
    legs: JointLeg[];
    seed: number;
    n?: number;
}): ScenarioOut[];
export {};
//# sourceMappingURL=prob-engine.d.ts.map