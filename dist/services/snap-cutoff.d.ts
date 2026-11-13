type Snap = Record<string, any>;
/** A time as its local calendar day, YYYY-MM-DD (UFCStats card dates parse to local midnight). */
export declare function localDay(ms: number): string;
/** A card date in any stored form ("November 07, 2026", "2026-11-07", an archive row's
 *  ISO time at local midnight) as the card's day, YYYY-MM-DD; '' when it does not parse. */
export declare function cardDayOf(raw: unknown): string;
/** When a snapshot was saved: lean snapshots stamp capturedAt, board snapshots `date`. */
export declare function snapTakenMs(s: Snap | null | undefined): number;
/** The moment a card counts as started: the books' first bell when it sits on the card's
 *  day, else 21:00 UTC on the card's Saturday (the Locks freeze, before any US prelims). */
export declare function cardStartMs(cardDay: string, firstBell?: unknown): number | null;
/** Each archived card's day, by the caller's event key. Built once per read and passed to
 *  preCardSnaps, so a panel that filters both stores scans the archive once. */
export declare function archiveCardDays(rows: unknown, keyOf: (event: string) => string): Map<string, string>;
/** Drop the saves made after their card started. The card's day is the newest snapshot's
 *  own `cardDate` (676+), else the archive's day for that card; a card with neither keeps
 *  every save, as before. Saves of a card that has not started are never touched. */
export declare function preCardSnaps<T extends Snap = Snap>(snaps: unknown, keyOf: (event: string) => string, cardDays: Map<string, string>): T[];
/** True once the upcoming card has started: the analyzer stops saving snapshots then,
 *  since a save made during the fights is not a read anyone could have bet, and on
 *  fight day it would replace that day's pre-card save. */
export declare function cardHasStarted(cardDay: string, firstBell: unknown, now?: number): boolean;
export {};
//# sourceMappingURL=snap-cutoff.d.ts.map