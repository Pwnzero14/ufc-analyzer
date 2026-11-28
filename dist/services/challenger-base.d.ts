import type { ChalRec } from './challenger-ready.js';
export type BaseSide = 'over' | 'under';
export interface BaseLeg {
    card: string;
    stat: string;
    side: BaseSide;
    hit: boolean;
}
/** The stats' short names, as the Challengers board writes them. */
export declare const CHAL_STAT_LABEL: Record<string, string>;
export declare const chalStatLabel: (stat: string) => string;
/** One stat and side of a Challenger's legs, with its own record and base. */
export interface BasePart {
    stat: string;
    side: BaseSide;
    /** Its legs on this stat and side with a posted line to compare, and its hits there. */
    legs: number;
    hit: number;
    /** This part's base rate, 0 to 1, weighted like these legs, and its edge in whole points. */
    rate: number;
    edge: number;
}
/** Its rate minus the base, in whole points, each rounded as it is shown. */
export declare const baseEdge: (hit: number, legs: number, rate: number) => number;
export interface SideBase {
    /** The base hit rate, 0 to 1: each covered leg counts its card's, stat's and side's rate. */
    rate: number;
    /** Its legs with posted lines to compare, and its hits among them. */
    legs: number;
    hit: number;
    /** Its rate on those legs minus the base, in whole points. */
    edge: number;
    /** Posted lines graded (each card and stat once), and cards. */
    lines: number;
    cards: number;
    /** Its legs by stat and side, most first, each with its own record and base. */
    parts: BasePart[];
}
/** One side's record over posted lines: hits and lines, pushes and lines with no result left out. */
export declare function sideRecord(lines: Array<{
    line: number;
    result: number | null;
}>, side: BaseSide): ChalRec;
/** The same-side base for a Challenger's legs, or null when none has a posted line to compare. */
export declare function chalSideBase(legs: BaseLeg[], rateOf: (card: string, stat: string, side: BaseSide) => ChalRec | null): SideBase | null;
//# sourceMappingURL=challenger-base.d.ts.map