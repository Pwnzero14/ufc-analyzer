export declare const SCORECARD_WIDTH = 804;
export interface JudgeCard {
    /** Index 0 is R1. null: the cell is blank (the round wasn't scored);
     *  NaN: something is there that didn't read. */
    red: Array<number | null>;
    blue: Array<number | null>;
    /** Rounds with ink in either point-deduction cell. */
    deducted: boolean[];
    /** 583: rounds whose own scores didn't read or check out. Only these are
     *  lost when the rest of the card is clean apart from them. */
    bad: boolean[];
    /** Whether the TOTAL cells agree with the rounds' sums; null when nothing
     *  was scored. */
    totalsOk: boolean | null;
    problems: string[];
}
export interface ScorecardRead {
    /** Round rows printed on the card (3 or 5). */
    rounds: number;
    judges: JudgeCard[];
    /** Per round (index 0 = R1): red's summed score minus blue's, when all three
     *  judges scored it and every check passed; null otherwise. */
    margins: Array<number | null>;
    /** 731: the "POINT DEDUCTIONS" box under the first judge's card: true when a
     *  line is written under its label ("R2 Brown 1pt Other"), false when it's
     *  empty, null when the label wasn't found. */
    deductionNote: boolean | null;
    problems: string[];
}
export declare function readScorecard(px: ArrayLike<number>, width: number, height: number): ScorecardRead;
//# sourceMappingURL=scorecard-reader.d.ts.map