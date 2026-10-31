export declare const STAB_PROP_TYPES: Record<string, string[]>;
export type StabSide = 'over' | 'under';
export interface StabDay {
    day: string;
    lean: StabSide | null;
}
export interface StabRec {
    hit: number;
    miss: number;
}
export type StabBucket = 'steady' | 'once' | 'more';
export interface StabRecord {
    cards: number;
    buckets: Record<StabBucket, StabRec>;
    byStat: Record<string, Record<StabBucket, StabRec>>;
}
/** The side changes in a day-by-day sequence (gaps with no lean are skipped). */
export declare function flipCount(seq: StabDay[]): number;
export declare const stabBucket: (flips: number) => StabBucket;
/** card key → "fighter|stat" → the side each day, oldest first. */
export declare function leanHistories(snaps: unknown, keyOf: (e: string) => string, norm: (n: string) => string): Map<string, Map<string, StabDay[]>>;
/** Past cards: each final lean graded at its line, split by how many times it flipped. */
export declare function stabilityRecord(snaps: unknown, archive: unknown, keyOf: (e: string) => string, norm: (n: string) => string): StabRecord;
//# sourceMappingURL=lean-stability.d.ts.map