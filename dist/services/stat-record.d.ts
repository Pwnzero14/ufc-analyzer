export interface StatRecordRow {
    source: string;
    lean: string;
    isHit: boolean;
    day?: string;
}
export type StatRecordTier = 'trust' | 'mid' | 'weak' | 'thin';
export interface StatRecordCell {
    source: string;
    lean: 'over' | 'under';
    hit: number;
    n: number;
    pct: number;
    tier: StatRecordTier;
}
export interface StatRecordStrip {
    cards: number;
    from: string;
    to: string;
    hit: number;
    n: number;
    cells: StatRecordCell[];
}
/** Cards the strip looks back over. */
export declare const STAT_RECORD_CARDS = 10;
/** Calls a cell needs before its % is shown and coloured. */
export declare const STAT_RECORD_MIN_N = 8;
/** At or above: gold (trust). */
export declare const STAT_RECORD_TRUST = 60;
/** Below: grey (weak). */
export declare const STAT_RECORD_WEAK = 50;
/** The record by stat and side over the last `cards` card days in `rows`. Null when no
 *  row carries a card day. Strongest cells first; cells under the sample floor last. */
export declare function statRecordStrip(rows: StatRecordRow[] | null | undefined, cards?: number): StatRecordStrip | null;
//# sourceMappingURL=stat-record.d.ts.map