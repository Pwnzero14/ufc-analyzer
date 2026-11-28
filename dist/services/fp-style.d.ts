import type { FightResult } from '../types/index.js';
/** Top third of each book's FP lines since April. PrizePicks scores FP its own way: not here. */
export declare const FP_STYLE_HIGH_LINE: Readonly<Record<string, number>>;
/** The board's moneyline at or under this is a favourite (about a 60% win chance). */
export declare const FP_STYLE_FAV_ML = -160;
export declare const FP_STYLE_TD15 = 1.95;
export declare const FP_STYLE_CTRL15 = 228;
export declare const FP_STYLE_FINISH_SHARE = 0.6;
export declare const FP_STYLE_FIGHTS = 8;
export declare const FP_STYLE_MIN_FIGHTS = 3;
export interface FpStyleProfile {
    /** Fights read (the last 8 on record, fewer when he has fewer). */
    n: number;
    td15: number;
    /** Control seconds per 15 minutes. */
    ctrl15: number;
    wins: number;
    finishWins: number;
    grappler: boolean;
    finisher: boolean;
}
export interface FpStyleCall {
    side: 'over' | 'under';
    /** The high-line cut this book's line cleared. */
    cut: number;
    moneyline: number;
    profile: FpStyleProfile;
}
/** His style over his last 8 fights. `fights` are his fights before the card, any order. */
export declare function fpStyleProfile(fights: FightResult[] | null | undefined): FpStyleProfile | null;
/** How the study's high-line favourites went (30 cards, 04-18 to 11-21): those who wrestle
 *  and finish, and every other favourite. Pick6, Underdog and Betr FP lines don't push. */
export declare const FP_STYLE_RECORD: Readonly<Record<'over' | 'under', {
    over: number;
    n: number;
}>>;
/** One of his own FP legs against the v98 call (Parlay Lab slip, Bet Check): whether his
 *  side goes with it, and how often his side won on the study's lines. */
export declare function fpStyleLegRead(call: FpStyleCall, dir: 'over' | 'under'): {
    agree: boolean;
    hit: number;
    n: number;
    pct: number;
};
/** The v98 side for one FP line: over for a favourite who wrestles and finishes, under for
 *  any other favourite, null off the high lines, off the three books, for a fighter who is
 *  not a -160 favourite, or with fewer than 3 UFC fights on record. */
export declare function fpStyleCall(o: {
    book: string | null | undefined;
    line: number | null | undefined;
    moneyline: number | null | undefined;
    fights: FightResult[] | null | undefined;
}): FpStyleCall | null;
/** The bottom of each book's middle third of FP lines since April. */
export declare const FP_MID_LINE: Readonly<Record<string, number>>;
/** Win chance (moneyline, vig removed) that counts as a favourite for the reads below the
 *  high lines (the mid-line under and the below-high over). */
export declare const FP_MID_FAV = 0.6;
/** His profile when a mid line on this book calls the under: a 60%+ favourite who finishes
 *  (60%+ of 2+ wins by KO, TKO or submission) and doesn't wrestle (short of 1.95 takedowns
 *  and 3:48 control per 15). Null when the read is silent. */
export declare function fpMidLineUnder(o: {
    book: string | null | undefined;
    line: number | null | undefined;
    winChance: number | null | undefined;
    fights: FightResult[] | null | undefined;
}): FpStyleProfile | null;
/** His profile when a line below v98's high cut on this book calls the over: a 60%+
 *  favourite who wrestles (1.95+ takedowns and 3:48+ control per 15) or isn't a finisher
 *  (60%+ of 2+ wins by KO, TKO or submission). Null when the read is silent. */
export declare function fpBelowHighOver(o: {
    book: string | null | undefined;
    line: number | null | undefined;
    winChance: number | null | undefined;
    fights: FightResult[] | null | undefined;
}): FpStyleProfile | null;
//# sourceMappingURL=fp-style.d.ts.map