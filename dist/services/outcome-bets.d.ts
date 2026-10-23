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
export type OutcomeGrade = {
    outcome: 'hit' | 'miss' | 'pending';
    actual: number | null;
    note?: string;
};
/** Grades one outcome leg. `get` returns the fighter's settled archive value for
 *  a prop type (WIN, MTH, RND, FightTime), or null. NO flips a YES. A no
 *  contest, or a draw on a bet that needs a winner named, stays pending so it
 *  can be graded by hand (books usually void those). */
export declare function gradeOutcome(stat: string, pick: string | null | undefined, dir: string, get: (propType: string) => number | null, manual?: 'hit' | 'miss' | null, line?: number | null): OutcomeGrade;
//# sourceMappingURL=outcome-bets.d.ts.map