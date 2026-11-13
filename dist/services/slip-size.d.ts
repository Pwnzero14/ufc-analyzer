export declare const SLIP_SIZE_KEY = "slip_size_record_v1";
/** Settled money slips each size needs before the note can show. */
export declare const SLIP_SIZE_MIN_N = 15;
/** The slip size the note shows from. */
export declare const SLIP_SIZE_BIG = 4;
export type SlipSizeBucket = '2' | '3' | '4+';
export declare const SLIP_SIZE_BUCKETS: readonly SlipSizeBucket[];
/** Only what this module reads from a Parlay Ledger row. */
export interface SlipSizeRow {
    n: number;
    outcome: string;
    stake: number | null;
    pl: number | null;
    placedAt: number;
}
export interface SlipSizeCell {
    slips: number;
    cashed: number;
    staked: number;
    net: number;
}
export type SlipSizeCells = Record<SlipSizeBucket, SlipSizeCell>;
export interface SlipSizeRecord {
    cells: SlipSizeCells;
    older: SlipSizeCells;
    newer: SlipSizeCells;
    from: number;
    to: number;
}
/** The ledger's settled slips with a stake and a known P&L, by size, overall and by
 *  half (oldest half of the slips by placement time, then the newest). Null when none. */
export declare function slipSizeRecord(rows: SlipSizeRow[] | null | undefined): SlipSizeRecord | null;
/** True when the record backs the note: 4+ leg slips have lost money overall, did worse
 *  than 2-leg slips overall and on each half, and both sizes have the sample. */
export declare function slipSizeBacksNote(rec: SlipSizeRecord | null | undefined): boolean;
/** What one size did, as the note says it: "5 of 62 cashed, −$329 on $1,598". */
export declare function slipSizeLine(c: SlipSizeCell, money: (x: number) => string): string;
//# sourceMappingURL=slip-size.d.ts.map