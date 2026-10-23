export type ExpAxis = 'length' | 'winner';
/** One outcome a leg needs. `side` is 'long' | 'short' on the length axis and the
 *  winning fighter's lowercased name on the winner axis. */
export interface ExpNeed {
    fight: string;
    axis: ExpAxis;
    side: string;
}
export interface ExpLegIn {
    fighter: string;
    opponent: string | null;
    /** 'OVER' | 'UNDER' (YES / NO on outcome bets). */
    dir: string;
    /** Placed source key: fp, ss, ss_r1, td, ft, ctrl, kd, ko, or an outcome kind (ml, itd, rnd, …). */
    stat: string;
    pick?: string | null;
    label?: string;
}
export interface ExpWagerIn {
    id: string;
    kind: 'straight' | 'slip';
    book: string;
    stake: number | null;
    legs: ExpLegIn[];
}
export interface ExpSide {
    dollars: number;
    unpriced: number;
    wagers: string[];
    legs: string[];
}
export interface ExpFight {
    key: string;
    a: string;
    b: string;
    long: ExpSide;
    short: ExpSide;
    winA: ExpSide;
    winB: ExpSide;
    /** Stake of every open wager touching this fight, once each. */
    dollars: number;
    wagers: number;
}
export interface ExpReport {
    fights: ExpFight[];
    /** Open stake on the card, once per wager. */
    dollars: number;
    wagers: number;
    /** Wagers with no stake recorded: counted, never priced. */
    unpriced: number;
    selfHedged: Array<{
        id: string;
        fight: string;
        axis: ExpAxis;
    }>;
    sameBet: Array<{
        ids: string[];
        needs: ExpNeed[];
    }>;
    /** The single fight side the most open money needs. */
    top: {
        fight: string;
        axis: ExpAxis;
        side: string;
        dollars: number;
        share: number;
    } | null;
}
export declare const fightKeyOf: (a: string | null | undefined, b: string | null | undefined) => string;
/**
 * The outcomes one leg needs. A count prop over needs time on the clock, so SS,
 * TD and control overs read as LONG and their unders as SHORT; R1 SS and KD say
 * nothing about length. FP over leans on the fighter having a good night, which
 * mostly means winning, so it reads as that fighter; FP under as the opponent.
 * Outcome bets name the winner, and their round set or method says the length.
 * Anything the leg doesn't clearly need is left out rather than guessed.
 */
export declare function legNeeds(leg: ExpLegIn): ExpNeed[];
export declare function buildExposure(wagers: ExpWagerIn[]): ExpReport;
//# sourceMappingURL=card-exposure.d.ts.map