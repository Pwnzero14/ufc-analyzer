export interface DsArchiveRow {
    fighter?: unknown;
    event?: unknown;
    date?: unknown;
    propType?: unknown;
    platform?: unknown;
    line?: unknown;
    result?: unknown;
    dismissed?: unknown;
}
export interface DsCard {
    event: string;
    ts: number;
    line: number;
    result: number;
    books: number;
}
export interface DsStat {
    key: string;
    label: string;
    /** Oldest first. */
    cards: DsCard[];
    over: number;
    under: number;
    push: number;
    /** Average of (what he did − the line), over his graded cards. */
    margin: number;
}
export declare const DS_STATS: Array<{
    key: string;
    label: string;
    types: string[];
}>;
/** Every graded past line on him, per stat: one entry per card (the median of the books' lines). */
export declare function dossierProps(rows: readonly DsArchiveRow[], name: string, same: (a: string, b: string) => boolean): DsStat[];
export interface DsBet {
    event: string;
    ts: number;
    stat: string;
    dir: 'OVER' | 'UNDER';
    line: number;
    book: string;
    slip: boolean;
    outcome: 'hit' | 'miss' | 'push' | 'open';
}
export interface DsBets {
    bets: DsBet[];
    hit: number;
    miss: number;
    open: number;
}
/**
 * His bets on this fighter. Singles (best_picks_placed_v1, keyed by event) carry their own
 * outcome; slip legs (parlay_placed_v1) are graded here against the archive's result for
 * that fighter, stat and card (PrizePicks FP on its own scale).
 */
export declare function dossierBets(placed: unknown, parlays: unknown, rows: readonly DsArchiveRow[], name: string, same: (a: string, b: string) => boolean): DsBets;
//# sourceMappingURL=dossier.d.ts.map