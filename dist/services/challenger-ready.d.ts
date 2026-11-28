import type { PromoLeg } from './fdr.js';
export declare const CHAL_READY_N = 40;
export declare const CHAL_READY_KEY = "challenger_ready_v1";
export interface ChalRec {
    h: number;
    n: number;
}
export type ChalThirds = [ChalRec, ChalRec, ChalRec];
export interface ChalReady {
    /** Hits and legs where it differs from the live lean. */
    h: number;
    n: number;
    cards: number;
    thirds: ChalThirds;
    /** Thirds where it hit more than it missed. */
    ahead: number;
    /** The newest card in its legs (card time). */
    through: number;
}
export type ChalStatus = 'on' | 'lucky' | 'behind' | 'fail';
export declare const CHAL_STATUS_LABEL: Record<ChalStatus, string>;
/** The Challengers board's verdict once a Challenger has enough legs: a one-sided z
 *  of 1.28 either way, and WINNING only when the luck gate keeps it. */
export declare function chalStatus(h: number, n: number, gated: boolean): ChalStatus;
/** Its legs by third of its cards, oldest first. Card i of N goes to third
 *  min(2, floor(3i/N)), the split the brain's retest uses for a season: 3 cards are
 *  one each, 4 cards go 2, 1, 1. */
export declare function chalThirds(legs: PromoLeg[]): ChalThirds;
/** Ahead of the live lean in a third: more hits than misses there. */
export declare const chalThirdAhead: (t: ChalRec) => boolean;
/** Its record once it has `min` legs where it differs from the live lean, else null. */
export declare function chalReady(legs: PromoLeg[], min?: number): ChalReady | null;
/** One stat and side of its legs as its card's BY STAT row shows it: its hits and legs
 *  with a posted line there, and that part's base rate, 0 to 1. */
export interface ChalBasePart {
    stat: string;
    side: 'over' | 'under';
    hit: number;
    legs: number;
    rate: number;
}
/** Its same-side base as its card's SAME SIDE row shows it (services/challenger-base.ts). */
export interface ChalBaseSummary {
    /** The base hit rate, 0 to 1. */
    rate: number;
    /** Its rate on the legs with a posted line, minus the base, in whole points. */
    edge: number;
    /** Posted lines graded, and its legs with a posted line to compare. */
    lines: number;
    legs: number;
    /** Each stat and side, most legs first, when it calls more than one. */
    parts?: ChalBasePart[];
}
export interface ChalReadyEntry extends ChalReady {
    id: string;
    tag: string;
    title: string;
    status: ChalStatus;
    base?: ChalBaseSummary;
}
export interface ChalReadyStore {
    v: 1;
    /** When the laptop counted it. */
    at: number;
    /** Settled results in the archive when it was counted (chalSettledRows): a recap
     *  that sees more knows results came in after the count. */
    settled: number;
    list: ChalReadyEntry[];
}
/** Archive rows with a settled result, read the way the card recap counts them. */
export declare function chalSettledRows(archive: unknown): number;
/** The saved list, or null when there isn't one. */
export declare function chalReadyStore(raw: unknown): ChalReadyStore | null;
/** Its record by stat beside each stat's base, e.g. "SS under 26/57 (46%) against 49%,
 *  FT under 4/24 (17%) against 21%". */
export declare function chalPartsClause(parts: ChalBasePart[]): string;
/** Its same-side base for the recap line, e.g. "taking its side on every posted line of
 *  its stats on its cards hit 41% (608 lines), so it did 6 points worse". */
export declare function chalBaseClause(b: ChalBaseSummary, n: number): string;
/** One line per ready Challenger, for the card recap. */
export declare function chalReadyLine(e: ChalReadyEntry): string;
//# sourceMappingURL=challenger-ready.d.ts.map