export declare const REASON_CALLS_KEY = "reason_calls_v1";
/** Graded calls a reason needs before it gets a verdict. */
export declare const REASON_MIN = 15;
/** Cards kept (newest first). */
export declare const REASON_KEEP_CARDS = 40;
export declare const REASON_STATS: readonly ["fp", "ss", "ss_r1", "td", "ft", "ctrl"];
export interface ReasonCall {
    line: number;
    platform?: string | null;
    rs: string[];
}
export interface ReasonCard {
    event: string;
    date: string;
    at: number;
    calls: Record<string, ReasonCall>;
}
export interface ReasonCalls {
    v: 1;
    cards: Record<string, ReasonCard>;
}
export type ReasonVerdict = 'adds' | 'same' | 'trails' | 'few';
export interface ReasonRow {
    stat: string;
    key: string;
    dir: 'up' | 'down';
    right: number;
    wrong: number;
    cards: number;
    rate: number;
    base: number;
    gap: number;
    verdict: ReasonVerdict;
}
export interface ReasonScore {
    cards: number;
    calls: number;
    graded: number;
    rows: ReasonRow[];
    byKey: Map<string, ReasonRow>;
}
/** A reason as stored: "+key" (pushes up), "-key" (down), or null when it has no direction. */
export declare function reasonEntry(icon: string | undefined, text: string, names: string[]): string | null;
/** Put one card's calls in (newest wins), keeping the newest REASON_KEEP_CARDS. */
export declare function withCard(store: unknown, cardKey: string, card: ReasonCard): ReasonCalls;
/** Grade every stored reason against the settled archive. */
export declare function scoreReasons(store: unknown, archive: unknown, keyOf: (e: string) => string, norm: (n: string) => string): ReasonScore;
/** The stored entry's lookup key for a reason on a stat ("ss|Hit rate|up"). */
export declare function reasonLookup(stat: string, entry: string | null): string | null;
//# sourceMappingURL=reason-score.d.ts.map