export declare const FIGHT_ODDS_ARCHIVE_KEY = "fight_odds_archive_v1";
/** American odds per fighter for each method. */
export type MovPrice = Record<string, {
    ko: number | null;
    sub: number | null;
    dec: number | null;
}>;
/** The fight's goes-the-distance price. */
export type DistPrice = {
    yes: number | null;
    no: number | null;
};
/** Per fighter: wins by KO / SUB in round 1, 2, 3 (…), and the distance price DK prints beside it. */
export type RoundMovPrice = Record<string, {
    dist?: number | null;
    ko?: number[];
    sub?: number[];
}>;
export interface Kept<T> {
    open: {
        at: number;
        p: T;
    };
    last: {
        at: number;
        p: T;
    };
}
export interface FightOddsBout {
    f1: string;
    f2: string;
    scheduledRounds?: number;
    mov?: Kept<MovPrice>;
    dist?: Kept<DistPrice>;
    rmov?: Kept<RoundMovPrice>;
    /** 696: every change of the two moneylines, [at, f1 odds, f2 odds], oldest first (first = opener seen). */
    ml?: Array<[number, number | null, number | null]>;
}
export interface FightOddsCard {
    event: string;
    date: string;
    firstAt: number;
    lastAt: number;
    bouts: Record<string, FightOddsBout>;
}
export interface FightOddsArchive {
    v: 1;
    cards: Record<string, FightOddsCard>;
}
/** Folds one price into a kept pair; true when something changed. */
export declare function keep<T>(cur: Kept<T> | undefined, p: T, now: number): {
    kept: Kept<T>;
    changed: boolean;
};
export declare function syncFightOddsArchive(): Promise<void>;
/** Fold in a few seconds after any of the three DK prices (or the card) change. */
export declare function watchFightOdds(): void;
//# sourceMappingURL=fight-odds-archive.d.ts.map