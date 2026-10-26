export declare const ROUND_TOTALS_ARCHIVE_KEY = "round_totals_archive_v1";
type Ladder = Record<string, {
    over: number | null;
    under: number | null;
}>;
/** DK: the whole Total Rounds ladder it posted (usually one point). */
export interface DkRoundsPrice {
    at: number;
    ladder: Ladder;
}
/** BetOnline: its one line. */
export interface BolRoundsPrice {
    at: number;
    line: number;
    over: number;
    under: number;
}
export interface RoundTotalsBout {
    f1: string;
    f2: string;
    scheduledRounds?: number;
    /** open = first price the app saw, last = the newest (at = when it first showed);
     *  BetOnline's seenAt = the last time it was read. */
    dk?: {
        open: DkRoundsPrice;
        last: DkRoundsPrice;
    };
    bol?: {
        open: BolRoundsPrice;
        last: BolRoundsPrice;
        seenAt: number;
    };
}
export interface RoundTotalsCard {
    event: string;
    date: string;
    firstAt: number;
    lastAt: number;
    bouts: Record<string, RoundTotalsBout>;
}
export interface RoundTotalsArchive {
    v: 1;
    cards: Record<string, RoundTotalsCard>;
}
/** Fold the two books' current round totals into the archive. */
export declare function syncRoundTotalsArchive(): Promise<void>;
/** Fold in a few seconds after either book's totals (or the card) change. */
export declare function watchRoundTotals(): void;
export {};
//# sourceMappingURL=round-totals-archive.d.ts.map