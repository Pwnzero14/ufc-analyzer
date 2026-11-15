import type { PredictionEvent, PropArchiveRecord } from '../types/index.js';
export type TargetStat = 'td' | 'ss_r1';
export type TargetSide = 'over' | 'under';
/** How far the predictor has to sit from a line before it is a target. */
export declare const TARGET_RULES: Record<TargetStat, {
    label: string;
    propType: string;
    minGap: number;
    minRel: number;
}>;
export interface TargetLine {
    book: string;
    line: number;
    overOk?: boolean;
    underOk?: boolean;
    rounds?: number;
}
/**
 * 708: R1 SS unders in 5-round fights rank first. Main events open slower: on
 * 8 cards with stored predictions the strip's unders went 16/23 → 18/23 with
 * this boost (halves 9/12 → 11/12, 7/11 → 7/11), and 5-round R1 lines went over
 * 17/46 (37%; the 11-06 audit had 19/58) against 44% for any R1 line.
 */
export declare const R1_5R_UNDER_BOOST = 0.3;
export interface StatTarget {
    name: string;
    stat: TargetStat;
    side: TargetSide;
    book: string;
    line: number;
    pred: number;
    /** In the side's favour: pred − line for an over, line − pred for an under. */
    gap: number;
    /** gap / line. */
    rel: number;
    /** 708: added to the ranking score (R1 SS unders in 5-round fights). */
    boost?: number;
}
/** The qualifying side at one book, or null. */
export declare function targetAt(name: string, stat: TargetStat, pred: number, l: TargetLine): StatTarget | null;
/** The ranking key: TD by takedowns, R1 SS by share of the line. */
export declare const targetScore: (t: StatTarget) => number;
/**
 * One target per fighter (his widest gap at any book; ties go to the better
 * number for the side), then the best `perSide` overs and unders.
 */
export declare function pickTargets(cands: StatTarget[], perSide?: number): {
    over: StatTarget[];
    under: StatTarget[];
};
export interface TargetRecord {
    cards: number;
    over: {
        hit: number;
        n: number;
    };
    under: {
        hit: number;
        n: number;
    };
    /** Every settled line of the stat on those cards: how often it went over. */
    base: {
        over: number;
        n: number;
    };
}
export declare const emptyRecord: () => TargetRecord;
/**
 * Replays the rule on every past card that has stored predictions and settled
 * lines: the archived line at each book (the latest one seen), the predictor's
 * number from that card, the top three each side, graded against the result.
 * A line the fighter landed exactly on is a push and is left out. Which sides a
 * book offered isn't archived, so every side counts here.
 */
export declare function replayTargets(events: PredictionEvent[], rows: PropArchiveRecord[], stat: TargetStat, now?: number): TargetRecord;
/**
 * 708: a column has no edge yet when 15+ graded targets hit no more than 3
 * points above the plain rate for that side (R1 SS overs: 11/24, 46%, against
 * 44% of all R1 lines going over).
 */
export declare function sideHasNoEdge(rec: TargetRecord | null | undefined, side: TargetSide): boolean;
/** "12/30 (40%)", or "none yet". */
export declare function fmtRec(c: {
    hit: number;
    n: number;
}): string;
//# sourceMappingURL=stat-targets.d.ts.map