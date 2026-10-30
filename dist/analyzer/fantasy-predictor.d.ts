import { type HistoricalScoringPlatform } from './fantasy-scoring.js';
import { type FighterRates, type LenDist } from './prob-engine.js';
/** A posted line and, when the book shows both prices, its de-vigged P(over). */
export type FpxLine = {
    line: number;
    book: string;
    pOver?: number | null;
};
export type FpxLines = {
    ss: FpxLine | null;
    td: FpxLine | null;
    ctrl: FpxLine | null;
};
/** Per-minute paces this fight's prop lines imply (ctrl in seconds). `src`
 *  says, per stat, whether the pace came from a line or the engine. */
export type FpxPace = {
    ss: number;
    nonSig: number;
    td: number;
    ctrlSec: number;
    kd: number;
    sub: number;
    src: {
        ss: string;
        td: string;
        ctrl: string;
    };
};
export type FpxStats = {
    ss: number;
    nonSig: number;
    td: number;
    ctrlSec: number;
    kd: number;
    sub: number;
    rev?: number;
};
export type FpxScenario = {
    key: string;
    won: boolean;
    method: 'KO/TKO' | 'SUB' | 'DEC';
    round: number;
    t: number;
    p: number;
    stats: FpxStats;
    fp: {
        ud: number;
        pp: number;
    };
};
export type FpxSummary = {
    win: number;
    loss: number;
    all: number;
    ceiling: number;
    floorWin: number;
};
export type FpxResult = {
    pace: FpxPace;
    expMin: number;
    rounds: number;
    pWin: number;
    koShare: number;
    oppKoShare: number;
    scenarios: FpxScenario[];
    ud: FpxSummary;
    pp: FpxSummary;
    pQuickR1: number;
    /** True when who wins and how came from DK's Method of Victory. */
    mov: boolean;
    /** Median of 4,000 simulated fights at the line paces, per posted FP book. */
    sims: Array<FpxSim>;
};
/** GLOW-UP 621 — one posted FP line across the simulated fights: the whole
 *  spread, and the spread inside the wins, the losses and each ending, so a win
 *  can still go under (a slow decision) and a loss can still go over (a busy
 *  striker on PrizePicks). */
export type FpxSim = {
    platform: HistoricalScoringPlatform;
    line: number;
    median: number;
    p10: number;
    p90: number;
    pOver: number;
    pOverWin: number;
    pOverLoss: number;
    ends: Record<string, {
        pOver: number;
        p10: number;
        p90: number;
        n: number;
    }>;
};
/** The whole-fight count a line implies. Books build these lines as pace ×
 *  expected minutes (the line predictor matches their openers that way), so a
 *  line is read as his average count, shifted by its de-vigged price when the
 *  book shows both sides. SS / CTRL: near-normal around the line. TD: a
 *  Poisson whose P(≥ next whole number) is the price's chance, else 50%. */
export declare function impliedTotal(kind: 'ss' | 'td' | 'ctrl', l: FpxLine): number;
/** Paces from the posted lines (count ÷ the markets' expected minutes); the
 *  engine's own pace stands in for a stat with no line. Non-sig strikes follow
 *  the SS line's scale. */
export declare function linePace(d: LenDist, r: FighterRates, lines: FpxLines, tune?: FpxTune): FpxPace;
/** Tunables, kept as inputs so the backtest can try them (dev). `winPace`:
 *  win/loss output ratios; `fin`: each side's share of wins that end early
 *  (his, then his opponent's), which decides who the finishes belong to;
 *  `revPerMin`: his reversal pace. */
export type FpxTune = {
    winPace?: {
        ss: number;
        td: number;
        ctrl: number;
    };
    fin?: [number, number] | null;
    revPerMin?: number;
    cvMul?: number;
    finBoost?: number;
    histW?: {
        ss: number;
        td: number;
        ctrl: number;
    };
    ctrlMatch?: number;
    ctrlCapSec?: number | null;
};
/** Expected stats for one ending at fight minute `t`. A KO/TKO win carries a
 *  knockdown half the time and the finishing submission is an attempt, the
 *  same rules the engine's FP simulation plays. */
export declare function scenarioStats(pace: FpxPace, t: number, won: boolean, method: 'KO/TKO' | 'SUB' | 'DEC', pWin: number, tune?: FpxTune): FpxStats;
/** Fantasy points for one ending, UD/Pick6/Betr scoring and PrizePicks'. The
 *  60-second R1 finish bonus is left out here (see pQuickR1). */
export declare function scenarioFp(s: FpxStats, won: boolean, method: string, round: number, t: number): {
    ud: number;
    pp: number;
};
/** 623 — DK's Method of Victory, de-vigged: his KO / SUB / decision wins and
 *  his opponent's (= his losses). The sharpest read of who finishes how. */
export type FpxMov = {
    winKo: number;
    winSub: number;
    winDec: number;
    lossKo: number;
    lossSub: number;
    lossDec: number;
};
export declare function predictFantasy(opts: {
    d: LenDist;
    r: FighterRates;
    lines: FpxLines;
    pWin: number;
    koShare: number;
    oppKoShare: number;
    fpLines: Array<{
        platform: HistoricalScoringPlatform;
        line: number;
    }>;
    seed: number;
    tune?: FpxTune;
    n?: number;
    mov?: FpxMov | null;
}): FpxResult;
/** How much wider than his SS pace spread a fight's output runs (621 backtest). */
export declare const FPX_CV_MUL = 1;
/** 622: weight on his own matchup pace when a line exists (0 = line only). */
export declare const FPX_HIST_W: {
    ss: number;
    td: number;
    ctrl: number;
};
/** 623b — the most control one fight can realistically hold: the larger of his
 *  own best control fight and the most this opponent has ever given up, times
 *  `mul`. Null without 3+ fights on both sides. */
export declare function ctrlCapSec(own: Array<{
    ctrlSecs?: number | null;
}> | null | undefined, oppHist: Array<{
    oppStats?: {
        ctrlSecs?: number | null;
    } | null;
}> | null | undefined, mul?: number): number | null;
export declare const FPX_CTRL_CAP_MUL = 1;
/** Average control seconds per fight minute across the cached roster. */
export declare const FPX_LEAGUE_CTRL = 12;
/** 622 — his control pace against this opponent: his own control seconds per
 *  minute, scaled by how much control this opponent has given up per minute
 *  (shrunk with 15 minutes of league average), against the league average. */
export declare function ctrlMatchPace(ownPerMin: number, oppHist: Array<{
    timeSecs?: number | null;
    oppStats?: {
        ctrlSecs?: number | null;
    } | null;
}> | null | undefined): {
    pace: number;
    allowed: number | null;
};
/** Stat multiplier on finishing wins (621 backtest). */
export declare const FPX_FIN_BOOST = 1.6;
/** GLOW-UP 619c — what one ending needs to clear a posted FP line: the SS total
 *  at its other stats (non-sig strikes riding along at `nonSigRatio` on
 *  Underdog / Pick6 / Betr), or the extra takedowns at its SS (5 each on both
 *  scorings). `gap` > 0 means it already clears by that much. */
export declare function fpNeeds(s: FpxStats, fpNow: number, line: number, scoring: 'ud' | 'pp', nonSigRatio: number): {
    gap: number;
    ss: number;
    extraTd: number;
    reach: boolean;
};
//# sourceMappingURL=fantasy-predictor.d.ts.map