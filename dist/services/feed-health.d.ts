export type FeedHealthBook = 'P6' | 'UD' | 'PP';
export interface FeedHealthRow {
    book: FeedHealthBook;
    stat: string;
    level: 'err' | 'warn';
    text: string;
    chip: string;
    fighters?: string[];
    ackKey: string;
}
/** Fewest fighters on a line before an all-empty flag counts as a broken read. */
export declare const FEED_HEALTH_MIN_LINES = 4;
/** A partial gap needs at least this many fighters and this share of the line. */
export declare const FEED_HEALTH_PARTIAL_MIN = 3;
export declare const FEED_HEALTH_PARTIAL_SHARE = 0.25;
/** The Pick6 FP same-for-everyone check needs this many fighters. */
export declare const FEED_HEALTH_SAME_MIN = 8;
/**
 * Slate Check rows for the stored lines. `payload` is what storage returns for the
 * line keys: { lines_pick6: { fighters, capturedAt }, lines_underdog: …, … }.
 * Books with no store are skipped (Slate Check already reports those).
 */
export declare function feedHealthRows(payload: Record<string, unknown> | null | undefined): FeedHealthRow[];
//# sourceMappingURL=feed-health.d.ts.map