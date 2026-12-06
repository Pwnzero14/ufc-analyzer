export declare const BOUT_HISTORY_KEY = "official_bout_history_v1";
type Bout = {
    f1: string;
    f2: string;
    scheduledRounds?: number;
};
type Card = {
    event: string;
    date: string;
    url: string;
    fighters: Bout[];
};
type Observed = {
    day: string;
    aliases: string[];
    booked: string[];
    completed?: string[];
    checkedAt?: number;
};
type History = Record<string, Observed>;
export type BoutCancellation = {
    reason: string;
    source?: string;
};
/** Keep previously booked pairs even after an upcoming card drops them. */
export declare function observeBookedBouts(raw: unknown, card: Card): History | null;
/** A partial results page, missing scores or a different card never confirms a cancellation. */
export declare function confirmCompletedBouts(raw: unknown, card: Card, scored: Bout[], now: number): History | null;
export declare function canceledBoutLookup(raw: unknown, now?: number): (event: string, placedAt: number, fighter: string, opponent: string | null | undefined) => BoutCancellation | undefined;
export declare function cancellationDisposition(legs: ReadonlyArray<BoutCancellation | undefined>): 'none' | 'partial' | 'void';
/** Cancellation decisions are shared by the archive ledger and the live tracker.
 *  1107: on a pick'em app (Underdog, PrizePicks, Pick6, Betr) a canceled leg just
 *  drops and the slip settles on the rest at the smaller slip's price, so
 *  `pickem` slips with 2+ live picks settle like any voided leg instead of waiting on the book. */
export declare function cancellationSettlement(legs: ReadonlyArray<BoutCancellation | undefined>, allVoided: boolean, recordedReturn: unknown, pickem?: boolean): {
    suppressPrice: boolean;
    awaitingBook: boolean;
    autoVoid: boolean;
};
export {};
//# sourceMappingURL=bout-cancellations.d.ts.map