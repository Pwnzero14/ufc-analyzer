export declare const RULE_BOARD_KEY = "rule_board_v1";
/** The legs a rule needs before the board judges it (fewer is EARLY). */
export declare const RULE_MIN_LEGS = 10;
/** The cards the saved list keeps card by card, the board's strip. */
export declare const RULE_BOARD_CARDS = 6;
export type RuleStatus = 'wait' | 'early' | 'on' | 'behind' | 'fail' | 'off';
export declare const RULE_STATUS_LABEL: Record<RuleStatus, string>;
/** The Rule Scoreboard's verdict on a rule's live record, by its rounded hit rate: ON
 *  TRACK at `keepAt` or better, FAILING at `floor` or less (a price rule only below
 *  it), BEHIND between; EARLY under RULE_MIN_LEGS legs, WAITING with none. A rule the
 *  switch turned off is SWITCHED OFF whatever its record. */
export declare function ruleStatus(h: number, n: number, keepAt: number, floor: number, off: boolean, price?: boolean): RuleStatus;
export interface RuleCardRec {
    key: string;
    date: string;
    h: number;
    n: number;
}
/** Its legs card by card, oldest first, its last `max` cards (the board's strip). */
export declare function ruleCardRecs(legs: ReadonlyArray<{
    ek: string;
    date: string;
    hit: boolean;
}>, max?: number): RuleCardRec[];
export interface RuleBoardEntry {
    id: string;
    version: number;
    title: string;
    stat: string;
    /** The side it calls. */
    side: 'over' | 'under';
    /** What its legs hit in the record it was built on, %. */
    promise: number;
    status: RuleStatus;
    /** Its side's legs since it shipped: the leans it flipped while on, and the ones it
     *  would have flipped while switched off. */
    h: number;
    n: number;
    cards: number;
    recent: RuleCardRec[];
    /** The switch's own window and state (rule_switch_v1). */
    sw?: {
        on: boolean;
        h: number;
        n: number;
        cards: number;
        changedAt: string | null;
    };
    /** Its same-side base, as its SAME SIDE row shows it (RULE_MIN_LEGS legs or more). */
    base?: {
        rate: number;
        edge: number;
        lines: number;
        legs: number;
    };
}
export interface RuleBoardStore {
    v: 1;
    /** When the laptop counted it. */
    at: number;
    /** Settled results in the archive when it was counted (chalSettledRows): a recap
     *  that sees more knows results came in after the count. */
    settled: number;
    list: RuleBoardEntry[];
}
/** The saved list, or null when there isn't one. An entry that doesn't read drops out;
 *  a base or switch that doesn't read drops out of its entry, which stays. */
export declare function ruleBoardStore(raw: unknown): RuleBoardStore | null;
/** True when two lists hold the same records, whatever order each object's keys come
 *  in: the laptop's storage hands objects back with their keys sorted, so comparing the
 *  saved list's JSON with a new one's would always differ. */
export declare function ruleBoardSame(a: readonly RuleBoardEntry[], b: readonly RuleBoardEntry[]): boolean;
/** Why a rule needs a look in the grading: FAILING, switched off, or worse than its
 *  same-side base. Empty when it doesn't. */
export declare function ruleFlags(e: RuleBoardEntry): string[];
/** One line per flip rule for the card recap, `cardKey` the recap's card. */
export declare function ruleBoardLine(e: RuleBoardEntry, cardKey: string): string;
export interface RuleChip {
    /** "⚠ v64 live 6/12 · FAILING" */
    text: string;
    tip: string;
    /** The status, for its colour. */
    tone: RuleStatus;
    warn: boolean;
}
/** The chip a pick a rule flipped wears beside the rule's reason. */
export declare function ruleChip(e: RuleBoardEntry): RuleChip;
/** Display-only: a ranked leg must still match the source lean and saved rule. */
export declare function parlayRuleChip(leg: {
    stat: string;
    direction: 'over' | 'under';
    offBoard?: boolean;
}, leanSide: string | null | undefined, entry: RuleBoardEntry | null | undefined): RuleChip | null;
/** The stats the flip rules flip, as the Rule Scoreboard reads them. */
export declare const RULE_FLIP_STATS: ReadonlySet<string>;
/** Which flip rule made each pick it could have made on one card, keyed
 *  `fighter|stat|side`: one read per fighter and stat, from the newest snapshot that has
 *  it (the card's pre-card lean snapshots), and only while that read carries the rule. */
export declare function ruleMadeKeys(cardSnaps: readonly unknown[]): Map<string, string>;
export interface RuleBoardPicks {
    /** The board picks it made, graded. */
    h: number;
    n: number;
    /** The cards they were on. */
    cards: number;
    /** Every other graded board pick on those cards, none of them a rule's. */
    rest: {
        h: number;
        n: number;
    };
}
/** Grades one pick on its card: true hit, false miss, null not settled (or a push). */
export type RuleLegGrade = (ek: string, fighter: string, stat: string, platform: string, side: string, line: number) => boolean | null;
/** Each flip rule's picks on the Best Picks board over every card: on each card's last
 *  saved board (the newest `date`; pass the saves from before each card), the picks a rule
 *  made (ruleMadeKeys on that card's lean snapshots), graded at the board's line, and the
 *  board's other picks on the cards where it made one. */
export declare function ruleBoardPicks(boardSnaps: unknown, leanSnaps: unknown, keyOf: (event: string) => string, grade: RuleLegGrade): Map<string, RuleBoardPicks>;
//# sourceMappingURL=rule-board.d.ts.map