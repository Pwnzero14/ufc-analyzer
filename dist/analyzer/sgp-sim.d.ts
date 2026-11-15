import type { FpxResult } from './fantasy-predictor.js';
import type { LenDist } from './prob-engine.js';
export type SgpMethod = 'KO/TKO' | 'SUB' | 'DEC';
/** One fighter's side: his predictor result and how far one fight's pace strays (cv). */
export type SgpSide = {
    res: FpxResult;
    cv: number;
};
/** The simulated fights, one entry per fight. `meth` indexes METHODS. */
export type SgpSims = {
    n: number;
    rounds: number;
    maxMin: number;
    aWon: Uint8Array;
    meth: Uint8Array;
    round: Uint8Array;
    t: Float32Array;
    ssA: Uint16Array;
    ssB: Uint16Array;
};
/** Strikes per ending, scaled to what landed. Backtest (dev/sgp_backtest.mjs, 123
 *  fights on 26 cards with SS lines on both fighters): given the ending that
 *  happened, the predictor's strikes ran 15% high in decisions and 45% high in
 *  submission fights (grappling, slow on the feet); KOs were on target. Fitted on
 *  either half, the other half's ladder Brier fell (0.1414 -> 0.1365, 0.1634 ->
 *  0.1517). All-card fit DEC 0.854, KO 1.055, SUB 0.548; KO kept at 1. */
export declare const SGP_SS_ADJ: Record<SgpMethod, number>;
/** The two fighters' paces move together this much (log-pace correlation, 11-13 store). */
export declare const SGP_PACE_RHO = 0.27;
export declare const SGP_SIMS = 24000;
/** Play the fight `n` times from fighter A's ending table, B's strikes from the
 *  mirrored ending in his own table. Null when the tables don't line up. */
export declare function simulateSgp(a: SgpSide, b: SgpSide, d: LenDist, opts: {
    seed: number;
    n?: number;
    rho?: number;
}): SgpSims | null;
/** An SGP's legs. Rounds are DK's Total Rounds: over 1.5 = still going at 7:30.
 *  `aMin`/`bMin` are ladder rungs (A lands at least that many). `most` is Most
 *  Significant Strikes (a tie loses). `distance` true = goes the distance. */
export type SgpLegs = {
    winner?: 'A' | 'B';
    method?: SgpMethod;
    roundsOver?: number;
    roundsUnder?: number;
    aMin?: number;
    bMin?: number;
    most?: 'A' | 'B';
    distance?: boolean;
};
export declare function sgpHit(s: SgpSims, i: number, L: SgpLegs): boolean;
/** Share of the simulated fights where every leg lands. */
export declare function sgpChance(s: SgpSims, L: SgpLegs): number;
/** American odds that break even at chance `p`. */
export declare function americanFair(p: number): number;
/** Decimal payout (stake included) for American odds; null when unreadable. */
export declare function decimalOf(american: number): number | null;
/** Expected return per 1 staked at chance `p` and the book's American price. */
export declare function sgpEv(p: number, american: number): number | null;
/** The highest ladder rung (multiples of 5, 10 and up) a fighter clears in at
 *  least `share` of the fights that meet `cond`; null with too few such fights. */
export declare function sgpRung(s: SgpSims, who: 'A' | 'B', cond: SgpLegs, share?: number, minFights?: number): number | null;
/** A ladder leg should almost never be the one that breaks the slip. */
export declare const SGP_RUNG_SHARE = 0.8;
export type SgpIdea = {
    key: string;
    title: string;
    legs: SgpLegs;
    p: number;
    fair: number;
};
/** Shapes whose legs win the same way, per fighter who has a real chance:
 *  a decision with volume, a decision with the most strikes, an early KO, a KO
 *  after the opening minutes, a win past 7:30 with volume, a submission. Each
 *  ladder rung is the one he clears in 80% of those fights. Kept between 6% and
 *  75% to hit, likeliest first, at most `max`. */
export declare function sgpIdeas(s: SgpSims, max?: number): SgpIdea[];
export declare const SGP_IDEA_MIN = 0.06;
export declare const SGP_IDEA_MAX = 0.75;
/** How often each fighter's own UFC fights fit the slip: the winner's fights that
 *  ended his way, and the other man's fights that ended the mirrored way. Rounds
 *  windows read from the fight's total time. Null side = no record. */
export type SgpHistFight = {
    result?: string | null;
    method?: string | null;
    timeSecs?: number | null;
    sigStr?: number | null;
    oppStats?: {
        sigStr?: number | null;
    } | null;
};
export declare function sgpHistoryFit(L: SgpLegs, histA: SgpHistFight[] | null | undefined, histB: SgpHistFight[] | null | undefined): {
    a: {
        fit: number;
        of: number;
    } | null;
    b: {
        fit: number;
        of: number;
    } | null;
};
export type SgpActual = {
    aWon: number | null;
    meth: number | null;
    t: number | null;
    ssA: number | null;
    ssB: number | null;
};
/** One saved slip against the result, by the same rules as sgpHit: 'void' for a no
 *  contest, 'pending' while a leg it needs hasn't settled (unless another leg
 *  already lost). A draw loses a winner leg (DK's moneyline is 3-way). */
export declare function sgpGradeActual(L: SgpLegs, x: SgpActual): 'hit' | 'miss' | 'pending' | 'void';
export type SgpReport = {
    n: number;
    hits: number;
    said: number;
    bands: Array<{
        lo: number;
        hi: number;
        n: number;
        said: number;
        hit: number;
    }>;
    priced: {
        n: number;
        hits: number;
        units: number;
        roi: number | null;
    };
    brier: number | null;
    brierFlat: number | null;
};
/** Settled slips (hit / miss only) as a report: called vs landed by chance band, and
 *  one unit on every slip DK priced at DK's price. brierFlat is the score of calling
 *  every slip at the night's own hit rate, the bar the chances have to beat. */
export declare function sgpReport(rows: Array<{
    p: number;
    am: number | null;
    out: 'hit' | 'miss';
}>): SgpReport;
//# sourceMappingURL=sgp-sim.d.ts.map