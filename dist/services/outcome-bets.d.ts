/** MTH row codes. 0 is never written; a method that didn't read writes no row. */
export declare const MTH: {
    readonly KO: 1;
    readonly SUB: 2;
    readonly UDEC: 3;
    readonly SDEC: 4;
    readonly MDEC: 5;
    readonly DQ: 6;
    readonly NC: 7;
    readonly DEC: 8;
};
/** UFCStats method text → MTH code; NaN when it didn't read. */
export declare function methodCode(method: string): number;
export interface OutcomeKind {
    key: string;
    /** Short name in the stat list and on ledger rows. */
    label: string;
    /** What a YES needs, said under the leg ("wins by KO/TKO in R1 or R2"). */
    says: (pick: string) => string;
    /** Round sets to choose from: value like "1,2" or "3,D", shown label. */
    picks?: Array<[value: string, label: string]>;
    /** Either fighter: the bet is on the fight, not on the named fighter. */
    fight?: boolean;
    /** Graded by hand: settle has nothing to grade it from. */
    hand?: boolean;
    /** Takes a points line beside the round (a round point spread). */
    spread?: boolean;
    /** The direction is over/under the selected point, not yes/no. */
    overUnder?: boolean;
    /** 751: the pick list's prompt and what a missing pick is called ("total rounds"). */
    pickHint?: string;
}
export declare const totalRoundsPicks: (scheduledRounds?: number) => ReadonlyArray<readonly [string, string]>;
/** A WIN + ROUNDS pick ("u0.5", "o2.5") as its side and Total Rounds point. */
export declare function winRoundsPick(pick: string | null | undefined): {
    under: boolean;
    line: number;
    mins: number;
    mark: string;
} | null;
/** A FIGHT RND + METHOD pick ("1:ko") as its round and method. */
export declare function fightRoundMethodPick(pick: string | null | undefined): {
    round: number;
    how: 'ko' | 'sub';
} | null;
/** A METHOD DBL CHANCE pick ("dec:ko") as the named fighter's method and the opponent's. */
export declare function methodDoublePick(pick: string | null | undefined): {
    mine: 'ko' | 'sub' | 'dec';
    theirs: 'ko' | 'sub' | 'dec';
} | null;
export declare const OUTCOME_KINDS: OutcomeKind[];
export declare const outcomeKind: (stat: string) => OutcomeKind | undefined;
export declare const outcomeSideLabel: (stat: string, dir: string) => string;
/** The leg's label on ledger rows: "KO + RND R1 or R2", "ML", "R3 SPREAD -1.5",
 *  or the typed wording. */
export declare function outcomeLabel(stat: string, pick: string | null | undefined, line?: number | null): string;
/** 557g: a saved leg's label as shown. ROUND legs on Decision were saved as
 *  "ROUND Decision" before he asked for plain "Decision". */
export declare const shownOutcomeLabel: (stat: string, label: string) => string;
/** Next state of a hand-grade tap: not graded → ✓ → ✗ → not graded. */
export declare const nextHandGrade: (cur: "hit" | "miss" | "pending" | null | undefined) => "hit" | "miss" | null;
/** 582: the round the fight ended in. The RND row, unless the FightTime row
 *  (total minutes, read with the finish time) puts the end in an earlier round:
 *  a half-posted UFCStats page once wrote RND 3 for a 4:28 round-1 TKO. */
export declare function roundEnded(get: (propType: string) => number | null): number | null;
/** `void`: the book voided the leg (587), so it stays 'pending' for any reader
 *  that doesn't know voids, and slips leave it out. */
export type OutcomeGrade = {
    outcome: 'hit' | 'miss' | 'pending';
    actual: number | null;
    note?: string;
    void?: boolean;
};
/** American odds → decimal; null when it isn't a price (|odds| under 100). */
export declare function decimalOdds(american: unknown): number | null;
/** 587: what a slip pays once `voids` of its `n` legs are voided, when the
 *  book's actual return isn't recorded. The book reprices without those legs:
 *  588: with each kept leg's own price (`keptOdds`, American) that is exact,
 *  the stake times their decimal odds; without them each leg is taken at the
 *  slip's average price. */
export declare function voidReducedPayout(stake: number | null, payout: number | null, n: number, voids: number, keptOdds?: unknown[]): number | null;
export type MostPropDef = {
    base: 'ss' | 'td';
    label: string;
    says: string;
    tie?: boolean;
};
export declare const MOST_PROPS: Record<string, MostPropDef>;
export declare const mostProp: (stat: string) => MostPropDef | undefined;
/** A MOST leg from the two fighters' counts. `manual` (a hand grade) wins. */
export declare function gradeMost(mine: number | null, theirs: number | null, dir: string, manual?: 'hit' | 'miss' | null, tie?: boolean): {
    outcome: 'hit' | 'miss' | 'pending';
    actual: number | null;
    oppActual: number | null;
    note?: string;
};
/** One game of a same game parlay: its fight key, label, and the price the book
 *  quoted for that game's legs together (American). FanDuel's SGP+ is several
 *  of these multiplied together; a plain SGP is one. */
export interface SgpGame {
    key: string;
    label: string;
    odds?: number;
}
/** What an SGP slip pays once some legs are voided. A game whose legs are all
 *  void drops out, and the rest pay at their own game prices, exactly. A game
 *  with only some legs void is repriced by the book in a way we can't know, so
 *  that falls back to voidReducedPayout's average-price estimate. */
export declare function sgpVoidPayout(stake: number | null, payout: number | null, legs: Array<{
    sgp?: string | null;
    void?: boolean;
}>, games: SgpGame[] | null | undefined): number | null;
/** A slip's payout after its voided legs drop: by game for a same game parlay,
 *  otherwise by each kept leg's own price (588) or the slip's average (587).
 *  `voided[i]` is whether `legs[i]` was voided. */
export declare function slipPayoutAfterVoids(stake: number | null, payout: number | null, legs: Array<{
    odds?: unknown;
    sgp?: string | null;
}>, voided: boolean[], games?: SgpGame[] | null): number | null;
/** The slip price the game prices give, decimal, or null if any game has none. */
export declare function sgpDecimal(games: SgpGame[]): number | null;
/** Grades one outcome leg. `get` returns the fighter's settled archive value for
 *  a prop type (WIN, MTH, RND, FightTime), or null. NO flips a YES. A no
 *  contest stays pending so it can be graded by hand (books void those).
 *  806: a draw settles. A 2-way moneyline is void (stake back); DK's same game
 *  parlay moneyline is "Moneyline (3 Way)", where Draw is its own outcome, so
 *  there (`threeWay`) it loses. Every other bet that names a winner (method,
 *  round, win + rounds, inside the distance, Gone in 60) loses on a draw. */
export declare function gradeOutcome(stat: string, pick: string | null | undefined, dir: string, get: (propType: string) => number | null, manual?: 'hit' | 'miss' | null, line?: number | null, opts?: {
    threeWay?: boolean;
}): OutcomeGrade;
//# sourceMappingURL=outcome-bets.d.ts.map