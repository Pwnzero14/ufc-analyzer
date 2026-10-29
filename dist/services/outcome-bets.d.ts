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
}
export declare const OUTCOME_KINDS: OutcomeKind[];
export declare const outcomeKind: (stat: string) => OutcomeKind | undefined;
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
/** Grades one outcome leg. `get` returns the fighter's settled archive value for
 *  a prop type (WIN, MTH, RND, FightTime), or null. NO flips a YES. A no
 *  contest, or a draw on a bet that needs a winner named, stays pending so it
 *  can be graded by hand (books usually void those). */
export declare function gradeOutcome(stat: string, pick: string | null | undefined, dir: string, get: (propType: string) => number | null, manual?: 'hit' | 'miss' | null, line?: number | null): OutcomeGrade;
//# sourceMappingURL=outcome-bets.d.ts.map