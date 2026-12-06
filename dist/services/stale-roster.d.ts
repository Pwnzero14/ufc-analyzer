export interface StaleRosterInput {
    /** prop_archive_v1 rows: fighter, date (the card's day), result. */
    archive: unknown;
    /** Newest fight date (YYYY-MM-DD) in each fighter's cached copy, by match key; absent
     *  when the fighter has no cached copy. */
    newestCached: Map<string, string>;
    /** When each fighter was last tried by this job (ms), by match key. */
    tried: Record<string, number>;
    /** The fighter's match key (the same normalising the cache key uses). */
    keyOf: (name: string) => string;
    now: number;
    /** Cards older than this many days are left alone. */
    lookbackDays?: number;
    /** Most fighters to return. */
    max?: number;
    /** Don't retry a fighter tried within this many hours. */
    retryHours?: number;
    /** 1094: tries in a row that found nothing new, by match key. Each one doubles the wait. */
    misses?: Record<string, number>;
}
/** 1094: hours to wait before trying a fighter again after `misses` empty tries in a row. */
export declare function retryWaitHours(misses: number, baseHours?: number): number;
export interface StaleFighter {
    name: string;
    key: string;
    cardDay: string;
    cachedThrough: string;
}
/** Fighters whose cached copy is behind a card they have a settled result on, newest card
 *  first. A day of slack either side covers archive dates stored at local midnight in UTC. */
export declare function staleRoster(inp: StaleRosterInput): StaleFighter[];
//# sourceMappingURL=stale-roster.d.ts.map