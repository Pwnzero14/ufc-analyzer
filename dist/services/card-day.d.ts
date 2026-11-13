/** How far back "since yesterday" looks. */
export declare const CARD_DAY_LOOKBACK_MS: number;
/** The panel shows from this many days before the card. */
export declare const CARD_DAY_LEAD_DAYS = 6;
/** ...until this long after the card's midnight (the main event ends after midnight). */
export declare const CARD_DAY_TAIL_MS: number;
export interface HistPoint {
    t: number;
    v: Record<string, number>;
}
/** A book's line as it stood at `at`: the last history point at or before then that has
 *  the book, or, when the book posted the line after `at`, the first number it posted.
 *  Null when the series never has the book. */
export declare function lineThen(series: HistPoint[] | null | undefined, token: string, at: number): number | null;
/** A book's newest line in the series, or null. */
export declare function lineNow(series: HistPoint[] | null | undefined, token: string): number | null;
/** Every book in the series, in the order they first appear. */
export declare function seriesBooks(series: HistPoint[] | null | undefined): string[];
export interface CardDayMove {
    then: number;
    now: number;
    delta: number;
    gain: number;
}
/** The move on one lean's book since `at` (or since it posted, if later), when it clears
 *  `minDelta`. `gain` is signed so positive means the line moved the lean's way (a lower
 *  line for an over, a higher one for an under), the sign the Best Picks vintage chip uses. */
export declare function moveSince(series: HistPoint[] | null | undefined, token: string, now: number, dir: 'over' | 'under', at: number, minDelta: number): CardDayMove | null;
/** Whether the panel shows for a card dated `cardTs` (its local midnight, as
 *  cardDateMs gives it), and the header word: CARD DAY, TOMORROW, CARD IN n DAYS.
 *  Null outside card week. */
export declare function cardDayWindow(cardTs: number, now?: number): {
    label: string;
    days: number;
} | null;
//# sourceMappingURL=card-day.d.ts.map