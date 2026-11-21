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
    ctrlMax?: number;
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
        mid: number;
        n: number;
        hist?: {
            rate: number;
            over: number;
            fights: number;
            model: number;
            mid: number;
            mean: number;
        };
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
    ns?: FpxNs | null;
    nsp?: FpxNsp | null;
    oppCtrlPace?: number;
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
    ctrlCapShare?: number | null;
    burstLast?: boolean;
    decHist?: FpxEndHist | null;
    decHistK?: number;
    decHistTd?: boolean;
    decHistCtrl?: boolean;
    decHistLoss?: boolean;
    decLine?: {
        own: HistFight[] | null | undefined;
        opp: HistFight[] | null | undefined;
        now?: number;
    } | null;
    decLineK?: number;
    decMidK?: number;
};
/** Expected stats for one ending at fight minute `t`. A KO/TKO win carries a
 *  knockdown half the time and the finishing submission is an attempt, the
 *  same rules the engine's FP simulation plays. */
export declare function scenarioStats(pace: FpxPace, t: number, won: boolean, method: 'KO/TKO' | 'SUB' | 'DEC', pWin: number, tune?: FpxTune, round?: number): FpxStats;
export type FpxNs = {
    a: number;
    b: number;
    n: number;
};
export declare const FPX_NS_K = 6;
export declare function nonSigFit(hist: Array<{
    sigStr?: number | null;
    totStr?: number | null;
    ctrlSecs?: number | null;
}> | null | undefined, k?: number): FpxNs | null;
export declare const NS_LEAGUE: {
    ss: number;
    ctrl: number;
    held: number;
    min: number;
    td: number;
};
export declare const NS_K = 30;
export declare const FPX_NS_MUL = 1.05;
export type FpxNsp = {
    own: number;
    opp: number;
    n: number;
    on: number;
};
type NsHist = {
    sigStr?: number | null;
    totStr?: number | null;
    ctrlSecs?: number | null;
    timeSecs?: number | null;
    td?: number | null;
    oppStats?: {
        sigStr?: number | null;
        totStr?: number | null;
        ctrlSecs?: number | null;
    } | null;
};
export declare function nsLeague(ss: number, ctrlMin: number, heldMin: number, t: number, td: number): number;
/** His non-sig factor and the opponent's give-up factor (1 = league). Null
 *  when neither record has a usable fight. */
export declare function nonSigProfile(own: NsHist[] | null | undefined, opp: NsHist[] | null | undefined, k?: number): FpxNsp | null;
/** Expected non-sig strikes for this SS, his control, the control he's under,
 *  the minutes and his takedowns. */
export declare function nonSigExpected(p: FpxNsp, ss: number, ctrlSec: number, heldSec: number, t: number, td: number): number;
/** The control seconds his opponent should have on him in this ending: the
 *  opponent's matchup control pace over the minutes, more when the opponent
 *  wins, never more than the minutes he isn't controlling himself. */
export declare function heldCtrlSec(oppPace: number, t: number, pWin: number, won: boolean, ownCtrlSec: number, ctrlWinPace?: number): number;
/** His control per minute over his record (seconds). */
export declare function ctrlPerMin(hist: Array<{
    ctrlSecs?: number | null;
    timeSecs?: number | null;
}> | null | undefined): number;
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
/** 624 — DK's Round and Method betting, de-vigged with the decision: his KO and
 *  SUB wins per round, his opponent's (= his losses), and the decision split
 *  between them. Every ending's chance straight from the market. */
export type FpxRoundMov = {
    winKo: number[];
    winSub: number[];
    lossKo: number[];
    lossSub: number[];
    winDec: number;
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
    rmov?: FpxRoundMov | null;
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
/** 624 — the most control one fight can hold as a share of its minutes: the
 *  largest share in his fights or given up by this opponent, over fights of 5+
 *  minutes (3 such fights between them), else the league's 95th percentile. */
export declare function ctrlCapShare(own: Array<{
    ctrlSecs?: number | null;
    timeSecs?: number | null;
}> | null | undefined, oppHist: Array<{
    timeSecs?: number | null;
    oppStats?: {
        ctrlSecs?: number | null;
    } | null;
}> | null | undefined, minSecs?: number): number;
/** 95th percentile of control per minute fought across the cached roster (fights of 5+ min). */
export declare const FPX_CTRL_SHARE_LEAGUE = 0.67;
export declare const FPX_CTRL_SHARE_MIN_SECS = 300;
/** 625 — per-minute SS and TD in this fight's two decision endings from history:
 *  his decision wins with what the opponent gave up in his decision losses, and
 *  his decision losses with what the opponent's victims landed in his decision
 *  wins. Each fight weighs 0.5^(years ago / half-life); `n` is the weight sum. */
export type FpxEndHist = {
    win: {
        ss: number;
        td: number;
        ctrl: number;
        n: number;
        fights: number;
    } | null;
    loss: {
        ss: number;
        td: number;
        ctrl: number;
        n: number;
        fights: number;
    } | null;
};
type FpxHistStats = {
    sigStr?: number | null;
    totStr?: number | null;
    td?: number | null;
    ctrlSecs?: number | null;
    kd?: number | null;
    rev?: number | null;
    sub?: number | null;
};
type HistFight = FpxHistStats & {
    date?: string | null;
    result?: string | null;
    method?: string | null;
    timeSecs?: number | null;
    round?: number | null;
    oppStats?: FpxHistStats | null;
};
export declare function decisionHistory(own: HistFight[] | null | undefined, oppHist: HistFight[] | null | undefined, now?: number, halfLifeYrs?: number): FpxEndHist;
export declare const FPX_DEC_HIST_HALF_LIFE = 2;
/** 625: fights of weight the line-based decision numbers carry against that history. */
export declare const FPX_DEC_HIST_K = 2;
/** 625: takedowns are pulled too (both halves of the backtest read better with them). */
export declare const FPX_DEC_HIST_TD = true;
/** 625: decision losses keep the line pace (pulling them raised the whole-line Brier). */
export declare const FPX_DEC_HIST_LOSS = false;
/** 625: control stays off: it cut decision-win CTRL misses (2.38 -> 2.20 min) but read worse on the early half. */
export declare const FPX_DEC_HIST_CTRL = false;
/** 626 — how often his wins are finishes, shrunk with one finish and one
 *  decision: with no DK method prices, a finisher owns more of the finishes and a
 *  decision fighter's wins go long more often (`tune.fin`). */
export declare function finishRate(hist: Array<{
    result?: string | null;
    method?: string | null;
}> | null | undefined): number;
/** 626 — fight length when DK's round markets are missing (the history fallback):
 *  the same finish times reweighted so the decision share is DK's distance price,
 *  else so `surv` of fights are still going at the pick'em fight-time line. */
export declare function fpxLenFallback(d: LenDist, opts: {
    pDec?: number | null;
    ftLine?: number | null;
    surv?: number;
}): {
    d: LenDist;
    how: 'distance' | 'ft-line';
} | null;
/** 626: pick'em fight-time lines went over 42% of the time across the archive. */
export declare const FPX_FT_LINE_SURV = 0.42;
/** 626: fights of weight the simulated decision-win % over carries against the
 *  history's rate at the line (4 read best on past lines; 1 and 2 ran too far). */
export declare const FPX_DEC_LINE_K = 4;
/** 626b — fights of weight the simulated middle of a decision win keeps against
 *  what this fight's full-length decision wins scored at that book. On 124 past
 *  decision wins (4 seeds) the shown FP missed by 17.1 / 16.0 a fight (early /
 *  late half) at the row's stats, 14.5 / 13.2 at K 1, 15.0 / 13.1 at K 2. */
export declare const FPX_DEC_MID_K = 1;
/** 626 — how often this fight's decision wins cleared `line` under `platform`'s
 *  scoring: his decision wins, plus the winners' scores in this opponent's
 *  decision losses, each weighted 0.5^(years ago / half-life). Only decisions of
 *  this fight's full length count (a 3-round decision says little about 25 minutes). */
export declare function decisionWinOverRate(own: HistFight[] | null | undefined, oppHist: HistFight[] | null | undefined, platform: HistoricalScoringPlatform, line: number, now?: number, fullMin?: number, halfLifeYrs?: number): {
    rate: number;
    n: number;
    over: number;
    fights: number;
    mean: number;
} | null;
/** 624: the finishing burst lands in the finishing round only. */
export declare const FPX_BURST_LAST = true;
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
/** 624: the fewest simulated fights any ending gets. */
export declare const FPX_MIN_SIMS_PER_END = 200;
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
export {};
//# sourceMappingURL=fantasy-predictor.d.ts.map