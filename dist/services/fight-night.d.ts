import { type BoutCancellation } from './bout-cancellations.js';
import type { FnLive } from './live-pace.js';
/** 580f: each finished card's recap, kept for the weekly study (newest 12 cards). */
export declare const FIGHT_NIGHT_RECAP_KEY = "fight_night_recap_v1";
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
    /** 587: the book voided it (a round bet whose round never started). */
    void?: boolean;
    canceled?: BoutCancellation;
    /** 806: a moneyline inside a DraftKings same game parlay (DK's 3-way one: a draw loses). */
    threeWay?: boolean;
    /** Slips holding this exact leg, and its own money when it is a straight bet. */
    slips: number;
    stake: number | null;
    payout: number | null;
    returned: number | null;
    /** 614: of those slips, the ones still alive or open (a pending leg only). */
    openSlips?: number;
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
    /** 580e: estimated walkout (ms), from the card's first bell and the fights before it. */
    eta?: number;
    /** 580e: UFCStats has posted rounds for it and it has no result yet. */
    onNow?: boolean;
    /** Laptop receipt time in ms; null while waiting, absent if not applicable. */
    r2Receipt?: number | null;
}
/** One range per fighter with a currently visible Round 2 SS estimate, not per line. */
export declare function fnFinalSsRanges(bout: FnBout): Array<{
    fighter: string;
    lo: number;
    hi: number;
}>;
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
    /** 807: Pick6 paid `returned` as a purple (boosted) payout. */
    purple?: boolean;
    state: 'cashed' | 'dead' | 'alive' | 'open' | 'void';
    canceled?: boolean;
    awaitingBook?: boolean;
    /** Fighters still to land, and the legs that missed. */
    left: string[];
    missed: string[];
    /** 580b: chance it cashes from here (alive / open slips), and how many of the
     *  open legs had a live read behind it. */
    chance?: number;
    liveLegs?: number;
    /** 580g: the one leg left, for the hedge helper. */
    last?: {
        fighter: string;
        label: string;
        dir: 'OVER' | 'UNDER';
        line: number | null;
        stat: string;
    };
    /** 658: the fight number of its next open leg and of its last one (an alive / open
     *  slip), or of the fight that decided it (a cashed or busted one). */
    nextNo?: number;
    lastNo?: number;
    decidedNo?: number;
    /** 699: every leg on the slip, for the Scenario dial's YOUR BETS. */
    legs?: Array<Pick<FnLeg, 'fighter' | 'stat' | 'label' | 'dir' | 'line' | 'book' | 'outcome' | 'pick' | 'void'>>;
}
/** 580f: one leg that missed by a hair. */
export interface FnNear {
    fighter: string;
    label: string;
    dir: 'OVER' | 'UNDER';
    line: number;
    actual: number;
    by: number;
    unit: string;
}
export interface FnRecap {
    hits: number;
    misses: number;
    net: number;
    staked: number;
    best: {
        what: string;
        net: number;
    } | null;
    worst: {
        what: string;
        net: number;
    } | null;
    near: FnNear[];
    /** Busted slips that lost only one leg, and what they would have paid. */
    oneAway: number;
    oneAwayPay: number;
    /** 667: what you bet, straight bets (Placed Ledger) and slips (Parlay Ledger) apart,
     *  then together. staked counts open bets too; net only graded ones. Optional: a
     *  phone feed from a laptop before 667 has none of these. */
    bets?: {
        placed: FnBetSum;
        parlay: FnBetSum & {
            cashed: number;
            dead: number;
        };
        total: FnBetSum;
    };
    /** 667: legs by stat and by side, hit / miss (graded legs, no voids). */
    byStat?: Array<{
        label: string;
        hits: number;
        misses: number;
    }>;
    sides?: {
        over: {
            hits: number;
            misses: number;
        };
        under: {
            hits: number;
            misses: number;
        };
    };
    /** 667: money by book. */
    byBook?: Array<{
        book: string;
        n: number;
        staked: number;
        net: number;
    }>;
    /** 667: the fight that made you the most and the one that cost the most. */
    bestFight?: {
        no: number;
        f1: string;
        f2: string;
        net: number;
    } | null;
    worstFight?: {
        no: number;
        f1: string;
        f2: string;
        net: number;
    } | null;
}
/** 667: one kind of bet's totals. */
export interface FnBetSum {
    n: number;
    staked: number;
    net: number;
    open: number; /** 667b: paid back on graded bets (stake included), so won and profit differ. */
    won?: number;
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
    /** 580h: the night's net after each finished fight, first fight first (fight 0 = before the card). */
    timeline: Array<{
        no: number;
        net: number;
    }>;
    /** 580f: once every fight has a result. */
    recap?: FnRecap;
}
/** 806: one leg's identity for matching a ledger leg to a Fight Night leg. */
export declare function fnGradeKey(fighter: string, stat: string, dir: string, line: unknown, book: string | null | undefined, pick: unknown, threeWay?: boolean): string;
export type FnLegGrade = {
    outcome: 'hit' | 'miss' | 'pending';
    actual: number | null;
    void?: boolean;
};
/** 806: every graded (or voided) leg of a Fight Night state, by fnGradeKey. On the phone,
 *  Bets reads the synced copy (up to a few hours old on card night) while Fight Night
 *  reads the laptop's live summary; a leg the copy still has pending takes this grade. */
export declare function fnLegGrades(st: FightNightState | null): Map<string, FnLegGrade>;
/** 658: how long ago, in words: "just now", "4m", "3h 50m". */
export declare function fnAgo(ms: number): string;
/** 658: where the night is. 'pre' is card day before the first fight has a result
 *  or a posted round; 'on' from then until every fight has one; 'over' after. */
export type FnPhase = 'later' | 'pre' | 'on' | 'over';
export declare function fnPhase(st: Pick<FightNightState, 'live' | 'done' | 'fights' | 'bouts' | 'recap'>): FnPhase;
/** The analyzer's normalizeName (nameBaseForm, then NAME_ALIASES), lowercased. */
export declare function fnNormName(name: string | null | undefined): string;
/** Same person: exact, same surname and first initial, or a two-name swap ("Yan Xiaonan"). */
export declare function sameFighter(a: string, b: string): boolean;
/** The ledgers' propTypesFor: archive prop types for a bet's stat, in priority order. (616: exported for the breakdown leans.) */
export declare function propTypesFor(stat: string, book: string | null): string[];
/** The analyzer's normalizeArchiveResult: FT and CTRL rows once stored seconds. */
export declare function archiveResult(propType: string, result: number): number;
export declare function buildFightNight(raw: Record<string, unknown>, now?: number): FightNightState | null;
//# sourceMappingURL=fight-night.d.ts.map