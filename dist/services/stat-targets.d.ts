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
}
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
/** "12/30 (40%)", or "none yet". */
export declare function fmtRec(c: {
    hit: number;
    n: number;
}): string;
//# sourceMappingURL=stat-targets.d.ts.map