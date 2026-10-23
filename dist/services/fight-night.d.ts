import type { FnLive } from './live-pace.js';
/** Storage keys buildFightNight reads. */
export declare const FIGHT_NIGHT_KEYS: string[];
export type FnOutcome = 'hit' | 'miss' | 'pending';
export interface FnLeg {
    fighter: string;
    opp: string | null;
    stat: string;
    label: string;
    dir: 'OVER' | 'UNDER';
    line: number | null;
    book: string | null;
    bookLabel: string;
    /** 557b: an outcome bet's round set or wording (services/outcome-bets.ts). */
    pick?: string;
    outcome: FnOutcome;
    actual: number | null;
    /** Slips holding this exact leg, and its own money when it is a straight bet. */
    slips: number;
    stake: number | null;
    payout: number | null;
    returned: number | null;
    /** The opponent on the bet isn't the one on the card: the original bout fell off. */
    oppChanged?: boolean;
    /** 566: the fight in progress, from the rounds UFCStats has posted (services/live-pace.ts). */
    live?: FnLive;
}
export interface FnBout {
    no: number;
    f1: string;
    f2: string;
    rounds: number;
    done: boolean;
    legs: FnLeg[];
}
export interface FnSlip {
    id: string;
    book: string | null;
    bookLabel: string;
    n: number;
    hits: number;
    misses: number;
    stake: number | null;
    payout: number | null;
    returned: number | null;
    state: 'cashed' | 'dead' | 'alive' | 'open' | 'void';
    /** Fighters still to land, and the legs that missed. */
    left: string[];
    missed: string[];
}
export interface FightNightState {
    v: 1;
    at: number;
    event: string;
    key: string;
    date: string;
    ts: number;
    /** The card's day through noon the next day. */
    live: boolean;
    /** Every bout, first fight of the night first; legs not on the card go to `off`. */
    bouts: FnBout[];
    off: FnLeg[];
    slips: FnSlip[];
    fights: number;
    done: number;
    /** The first fight without a result, once any fight has one. */
    next: number | null;
    money: {
        net: number;
        settled: number;
        riding: number;
        ridingWin: number;
        bets: number;
    };
}
/** The analyzer's normalizeName (nameBaseForm, then NAME_ALIASES), lowercased. */
export declare function fnNormName(name: string | null | undefined): string;
export declare function buildFightNight(raw: Record<string, unknown>, now?: number): FightNightState | null;
//# sourceMappingURL=fight-night.d.ts.map