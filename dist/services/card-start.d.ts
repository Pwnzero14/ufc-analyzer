import type { StoredCard } from './card-week.js';
export declare const FIGHT_STARTS_KEY = "fight_starts_v1";
export declare const CARD_START_KEY = "card_start_v1";
/** Set once the card's first fight has graded, which ends the fight-day line refresh. */
export declare const CARD_STARTED_KEY = "card_started_v1";
export declare const FIRST_BELL_LEAD_MS: number;
export declare const LAST_REFRESH_MARGIN_MS = 60000;
export type StartSource = 'ud' | 'pp';
export interface StartSeen {
    name: string;
    at: number;
}
/** By normalized fighter name, then book: the start time last seen and when. */
export type FightStarts = Record<string, Partial<Record<StartSource, {
    at: number;
    seen: number;
}>>>;
export interface CardStart {
    event: string;
    date: string;
    at: number;
    src: StartSource;
    fighter: string;
}
export interface CardStarted {
    event: string;
    date: string;
    at: number;
}
/** Underdog's lines payload: each appearance's match (games or solo_games) has `scheduled_at`. */
export declare function startsFromUnderdog(data: any): StartSeen[];
/** PrizePicks' projections payload: each MMA/UFC projection carries `start_time`. */
export declare function startsFromPrizePicks(data: any): StartSeen[];
/** Fold one fetch's times in: the earliest per fighter this fetch wins for that book;
 *  entries no book has re-sent in 10 days are dropped. */
export declare function mergeFightStarts(prev: unknown, seen: StartSeen[], src: StartSource, now?: number): FightStarts;
/** The card's first bell: the earliest start time any book gives one of its fighters. */
export declare function cardFirstBell(card: StoredCard, starts: FightStarts | null | undefined): CardStart | null;
/** A stored first bell or started mark, if it is this card's. */
export declare function forCard<T extends {
    event: string;
    date: string;
}>(v: unknown, card: StoredCard): T | null;
//# sourceMappingURL=card-start.d.ts.map