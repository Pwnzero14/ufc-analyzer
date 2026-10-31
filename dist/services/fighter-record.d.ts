export declare const FR_PROP_TYPES: Record<string, string[]>;
export declare const FR_STAT_LABEL: Record<string, string>;
/** Graded leans on one stat before it can be called a blind spot or a strength. */
export declare const FR_MIN_STAT = 4;
export interface FrCell {
    hit: number;
    miss: number;
}
export interface FrEntry {
    stats: Record<string, FrCell>;
    cards: number;
    last: string;
}
export interface FrSummary {
    tone: 'blind' | 'strong' | 'plain';
    stat: string | null;
    hit: number;
    miss: number;
    label: string;
    parts: string;
}
/** name (as `norm` keys it) → his record, from every past card with a settled result. */
export declare function buildFighterRecords(snaps: unknown, archive: unknown, keyOf: (event: string) => string, norm: (name: string) => string): Map<string, FrEntry>;
/** The chip's reading of one fighter's record, or null under 2 graded leans. */
export declare function frSummary(e: FrEntry | undefined): FrSummary | null;
//# sourceMappingURL=fighter-record.d.ts.map