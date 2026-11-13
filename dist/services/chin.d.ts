export interface ChinFight {
    event?: string | null;
    date?: string | null;
    result?: string | null;
    method?: string | null;
    timeSecs?: number | null;
    kd?: number | null;
    oppStats?: {
        sigStr?: number | null;
        sigStrBody?: number | null;
        sigStrLeg?: number | null;
        kd?: number | null;
    } | null;
}
/** Fight KO chance below this: the FT over. */
export declare const CHIN_LOW_CUT = 0.25;
/** Fight KO chance at or above this: the FT under. */
export declare const CHIN_HIGH_CUT = 0.32;
/** FT lines shorter than this carry no signal. */
export declare const CHIN_MIN_FT_LINE = 10;
export interface DamageDebt {
    /** Head strikes absorbed, recency-weighted, in hundreds. */
    head: number;
    /** Knockdowns absorbed, recency-weighted. */
    kd: number;
    /** KO/TKO losses, recency-weighted. */
    koLoss: number;
    /** Decided fights in the last 3 years. */
    fights: number;
}
export declare function damageDebt(history: ChinFight[] | null | undefined, at: number): DamageDebt;
export interface FinishPower {
    /** KO/TKO wins per fight over the last 5 years, shrunk toward 25% by 3 fights. */
    koRate: number;
    /** Knockdowns landed per 15 minutes over the last 5 years, shrunk toward 0.3. */
    kd15: number;
}
export declare function finishPower(history: ChinFight[] | null | undefined, at: number): FinishPower;
/** The chance he is knocked out (KO/TKO) by this opponent. */
export declare function koLossChance(me: DamageDebt, opp: FinishPower): number;
export interface FightKoRead {
    fight: number;
    a: number;
    b: number;
}
/** The chance this fight ends by KO/TKO either way, from both histories as of `at`.
 *  Null unless both histories are there (an empty one is a UFC debut, which counts). */
export declare function fightKoChance(aHistory: ChinFight[] | null | undefined, bHistory: ChinFight[] | null | undefined, at: number): FightKoRead | null;
//# sourceMappingURL=chin.d.ts.map